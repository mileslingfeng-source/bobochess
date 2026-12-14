import { useEffect, useMemo, useState } from 'react';
import {
  onlineClient,
  type BillingInfoDto,
  type PlayerAccount,
  type RechargeOrderDto,
} from '../services/onlineClient';
import {
  getCopiesNeededForNextStar,
  LITTLE_LEGEND_MAP,
  LITTLE_LEGEND_RARITY_META,
  LITTLE_LEGEND_RARITY_ORDER,
  LITTLE_LEGENDS,
  STARTER_LITTLE_LEGEND_ID,
  type LittleLegendRarity,
  type LittleLegendSpeciesId,
  type PackDropItem,
} from '../shared/data/littleLegends';
import {
  getCachedLittleLegendPortrait,
  LittleLegendStage3D,
  renderLittleLegendPortrait,
} from '../game/LittleLegendPreview3D';
import { CHAMPION_SKINS } from '../shared/data/championSkins';
import { ARENA_SCENES } from '../shared/data/arenaScenes';
import {
  DUAL_SIGN_IN_REWARDS,
  FIRST_TOPUP_BONUS,
  RECHARGE_TIERS,
  SUMMON_PACK_BUNDLES,
  VIP_PLANS,
  type VipTierId,
} from '../shared/data/liveOpsCatalog';
import { RANK_TIERS } from '../shared/core/rankSystem';
import { COMMUNITY_LINKS } from '../shared/data/communityLinks';
import './StarlightVaultModal.css';

export type VaultTabId = 'legends' | 'backpack' | 'vip_shop' | 'skins' | 'signin' | 'recharge' | 'rank_rules';

interface StarlightVaultModalProps {
  open: boolean;
  initialTab?: VaultTabId;
  account: PlayerAccount;
  onAccountUpdated: (profile: PlayerAccount) => void;
  onSelectLittleLegend: (speciesId: LittleLegendSpeciesId) => void;
  onOpenProfile?: () => void;
  onClose: () => void;
}

/**
 * Displays the REAL 3D-rendered Babylon.js portrait of any Little Legend (cached in memory).
 */
function LittleLegendPortraitImg({
  speciesId,
  star = 1,
  alt,
}: {
  speciesId: LittleLegendSpeciesId;
  star?: 1 | 2 | 3;
  alt: string;
}) {
  const [src, setSrc] = useState<string | undefined>(() => getCachedLittleLegendPortrait(speciesId, star));

  useEffect(() => {
    let alive = true;
    const cached = getCachedLittleLegendPortrait(speciesId, star);
    if (cached) {
      setSrc(cached);
      return;
    }
    void renderLittleLegendPortrait(speciesId, star).then((url) => {
      if (alive && url) setSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [speciesId, star]);

  if (!src) {
    return <div className="sv-portrait-skeleton" />;
  }
  return <img className="sv-portrait-img" src={src} alt={alt} draggable={false} />;
}

/**
 * Faceted Starlight Shard Crystal SVG for blind-box shard reveals (AAA vector icon, zero cheap emoji).
 */
function StarShardCrystalSvg({ color, size = 56 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="sv-shard-svg">
      <defs>
        <linearGradient id={`sh_${color.replace('#', '')}`} x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor={color} />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>
      <polygon points="32,4 52,22 44,58 20,58 12,22" fill={`url(#sh_${color.replace('#', '')})`} stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.5" />
      <polygon points="32,4 42,24 32,58 22,24" fill="#ffffff" fillOpacity="0.22" />
      <polygon points="12,22 22,24 32,58 20,58" fill="#000000" fillOpacity="0.22" />
      <circle cx="32" cy="22" r="3" fill="#ffffff" fillOpacity="0.9" />
    </svg>
  );
}

const RARITY_RANK: Record<LittleLegendRarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

export function StarlightVaultModal({
  open,
  initialTab = 'legends',
  account,
  onAccountUpdated,
  onSelectLittleLegend,
  onOpenProfile,
  onClose,
}: StarlightVaultModalProps) {
  const [tab, setTab] = useState<VaultTabId>(initialTab);
  const [mallCat, setMallCat] = useState<'featured' | 'vip' | 'arenas' | 'items'>('featured');
  const [justBoughtArena, setJustBoughtArena] = useState<{ id: string; name: string } | null>(null);
  const [selectedBagId, setSelectedBagId] = useState<string>('item_summon_pack');
  const [signInPage, setSignInPage] = useState<0 | 1 | 2 | 3>(0);
  const [rarityFilter, setRarityFilter] = useState<LittleLegendRarity | 'all'>('all');
  const [inspectLegendId, setInspectLegendId] = useState<LittleLegendSpeciesId>(
    (account.littleLegendId as LittleLegendSpeciesId) || STARTER_LITTLE_LEGEND_ID,
  );
  const [previewStar, setPreviewStar] = useState<1 | 2 | 3>(account.littleLegendStar ?? 1);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [packQty, setPackQty] = useState<Record<string, number>>({ pack_x1: 1, pack_x5: 1, pack_x10: 1 });
  const [cdkInput, setCdkInput] = useState('');
  const [skinSeriesFilter, setSkinSeriesFilter] = useState<string>('all');

  // Interactive Blind-Box Opening Ceremony State (NEVER instant!)
  const [ceremonyPacks, setCeremonyPacks] = useState<PackDropItem[][] | null>(null);
  const [ceremonyPackIdx, setCeremonyPackIdx] = useState(0);
  const [ceremonyStage, setCeremonyStage] = useState<'charging' | 'burst' | 'reveal'>('charging');
  const [flippedIndices, setFlippedIndices] = useState<boolean[]>([false, false, false, false, false]);

  // TRC20 Billing State
  const [billingInfo, setBillingInfo] = useState<BillingInfoDto | null>(null);
  const [activeOrder, setActiveOrder] = useState<RechargeOrderDto | null>(null);
  const [customUsdt, setCustomUsdt] = useState('10');
  const [sponsorCdk, setSponsorCdk] = useState('');
  const [countdownSec, setCountdownSec] = useState(0);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setToast('');
    const curDay = ((account.signInStreak ?? 0) % 31) + 1;
    setSignInPage(curDay <= 7 ? 0 : curDay <= 14 ? 1 : curDay <= 21 ? 2 : 3);
    const curId = (account.littleLegendId as LittleLegendSpeciesId) || STARTER_LITTLE_LEGEND_ID;
    if (LITTLE_LEGEND_MAP[curId]) {
      setInspectLegendId(curId);
      setPreviewStar(account.ownedLegends?.[curId]?.star ?? 1);
    }
  }, [open, initialTab]);

  // Escape key cleanly closes the modal (never gets stuck!)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (ceremonyPacks) {
          if (ceremonyStage === 'reveal') setCeremonyPacks(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, ceremonyPacks, ceremonyStage]);

  // Drive suspenseful Blind-Box charging -> burst -> 5-card reveal animation
  useEffect(() => {
    if (!ceremonyPacks) return;
    setCeremonyStage('charging');
    setFlippedIndices([false, false, false, false, false]);
    const t1 = window.setTimeout(() => setCeremonyStage('burst'), 1350);
    const t2 = window.setTimeout(() => setCeremonyStage('reveal'), 1900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ceremonyPacks, ceremonyPackIdx]);

  // Load TRC20 billing info when opening recharge tab
  useEffect(() => {
    if (!open || tab !== 'recharge') return;
    void onlineClient
      .getBillingInfo()
      .then((info) => {
        setBillingInfo(info);
        const pending = info.orders.find((o) => o.status === 'pending');
        if (pending) setActiveOrder(pending);
      })
      .catch(() => {});
  }, [open, tab]);

  // Auto-poll pending TRC20 order every 5 seconds + live countdown
  useEffect(() => {
    if (!open || !activeOrder || activeOrder.status !== 'pending') return;
    const updateClock = () => {
      const left = Math.max(0, Math.floor((Date.parse(activeOrder.expiresAt) - Date.now()) / 1000));
      setCountdownSec(left);
    };
    updateClock();
    const secTimer = window.setInterval(updateClock, 1000);
    const pollTimer = window.setInterval(() => {
      void onlineClient
        .pollRechargeOrder(activeOrder.id)
        .then((res) => {
          setActiveOrder(res.order);
          if (res.order.status === 'paid' && res.profile) {
            onAccountUpdated(res.profile);
            setToast(`🎉 充值成功！订单 ${res.order.id} 已自动到账 +${res.order.creditedVouchers ?? res.order.expectedVouchers} 星券！`);
          }
        })
        .catch(() => {});
    }, 5000);
    return () => {
      window.clearInterval(secTimer);
      window.clearInterval(pollTimer);
    };
  }, [open, activeOrder?.id, activeOrder?.status, onAccountUpdated]);

  const ownedLegends = account.ownedLegends ?? {};
  const ownedSkins = new Set(account.ownedSkins ?? []);
  const equippedSkins = account.equippedSkins ?? {};
  const ownedArenas = new Set(account.ownedArenas && account.ownedArenas.length > 0 ? account.ownedArenas : ['starlight']);
  const equippedArenaId = account.equippedArenaId || 'starlight';
  const pity = account.gachaPity ?? {
    packsSinceLegend: 0,
    packsSinceEpic: 0,
    packsSinceLegendary: 0,
    totalPacksOpened: 0,
  };

  const filteredLegends = useMemo(
    () =>
      LITTLE_LEGENDS.filter((l) => rarityFilter === 'all' || l.rarity === rarityFilter).sort((a, b) => {
        const oa = ownedLegends[a.id] ? 1 : 0;
        const ob = ownedLegends[b.id] ? 1 : 0;
        if (oa !== ob) return ob - oa;
        return LITTLE_LEGEND_RARITY_ORDER.indexOf(b.rarity) - LITTLE_LEGEND_RARITY_ORDER.indexOf(a.rarity);
      }),
    [rarityFilter, ownedLegends],
  );

  const filteredSkins = useMemo(
    () => CHAMPION_SKINS.filter((s) => skinSeriesFilter === 'all' || s.series === skinSeriesFilter),
    [skinSeriesFilter],
  );

  if (!open) return null;

  const runAction = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setToast('');
    try {
      await fn();
    } catch (err) {
      setToast(`⚠️ ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleOpenPacks = (count: number) =>
    runAction(async () => {
      const res = await onlineClient.openSummonPacks(count);
      onAccountUpdated(res.profile);
      setCeremonyPackIdx(0);
      setCeremonyPacks(res.results);
    });

  const handleFlipCard = (idx: number) => {
    if (ceremonyStage !== 'reveal') return;
    setFlippedIndices((prev) => {
      if (prev[idx]) return prev;
      const next = [...prev];
      next[idx] = true;
      return next;
    });
  };

  const handleCascadeFlipAll = () => {
    if (ceremonyStage !== 'reveal') return;
    flippedIndices.forEach((already, idx) => {
      if (already) return;
      window.setTimeout(() => {
        setFlippedIndices((prev) => {
          const next = [...prev];
          next[idx] = true;
          return next;
        });
      }, idx * 240);
    });
  };

  const handleCraftLegend = (speciesId: LittleLegendSpeciesId) =>
    runAction(async () => {
      const res = await onlineClient.craftLittleLegend(speciesId);
      onAccountUpdated(res.profile);
      setToast(`🎉 已合成【${LITTLE_LEGEND_MAP[speciesId].name}】！`);
    });

  const handleStarUpLegend = (speciesId: LittleLegendSpeciesId) =>
    runAction(async () => {
      const res = await onlineClient.starUpLittleLegend(speciesId);
      onAccountUpdated(res.profile);
      const nextStar = res.profile.ownedLegends?.[speciesId]?.star ?? 2;
      setPreviewStar(nextStar);
      setToast(`⭐ 【${LITTLE_LEGEND_MAP[speciesId].name}】成功升星至 ${nextStar}★ 形态！`);
    });

  const handleBuyPacks = (bundleId: string) =>
    runAction(async () => {
      const qty = Math.max(1, packQty[bundleId] ?? 1);
      const res = await onlineClient.buySummonPackBundle(bundleId, qty);
      onAccountUpdated(res.profile);
      setToast(`📦 购买成功！获得 +${res.packsAdded} 个召唤盲盒（消耗 ${res.totalCost} 星券）`);
    });

  const handleActivateVip = (planId: VipTierId) =>
    runAction(async () => {
      const plan = VIP_PLANS[planId];
      if ((account.vouchers ?? 0) < plan.priceVouchers) {
        // Zero-friction direct checkout: jump straight to TRC20 payment for this monthly card!
        const targetTierId = planId === 'svip' ? 'usdt_10' : 'usdt_5';
        setTab('recharge');
        const orderRes = await onlineClient.createRechargeOrder(targetTierId);
        setActiveOrder(orderRes.order);
        setToast(`💳 正在为您直付【${plan.name}】：请精确转账 ${orderRes.order.exactUsdt.toFixed(3)} USDT，秒到账后即可立享月卡特权！`);
        return;
      }
      const res = await onlineClient.activateVipPlan(planId);
      onAccountUpdated(res.profile);
      setToast(`👑 恭喜开通【${res.planName}】30 天！立返星券已到账！`);
    });

  const handleClaimVipDaily = (planId: VipTierId) =>
    runAction(async () => {
      const res = await onlineClient.claimDailyVipReward(planId);
      onAccountUpdated(res.profile);
      setToast(`🎁 领取成功！+${res.vouchersGained} 星券${res.shardsGained > 0 ? ` +${res.shardsGained} 碎片` : ''}`);
    });

  const handleDailySignIn = () =>
    runAction(async () => {
      const res = await onlineClient.claimDailySignIn();
      onAccountUpdated(res.account);
      setToast(`📅 第 ${res.dayClaimed} 日签到成功！奖励已发放到账`);
    });

  const handleClaimVipSignInBonus = () =>
    runAction(async () => {
      const res = await onlineClient.claimVipSignInBonus();
      onAccountUpdated(res.profile);
      setToast(`👑 今日月卡尊享签到奖励补领成功！`);
    });

  const handleBuySkin = (skinId: string) =>
    runAction(async () => {
      const res = await onlineClient.buyChampionSkin(skinId);
      onAccountUpdated(res.profile);
      setToast(`🎨 皮肤购买并自动装备成功！进入对局即可展现 3D 专属外观！`);
    });

  const handleEquipSkin = (championId: string, skinId: string | null) =>
    runAction(async () => {
      const res = await onlineClient.equipChampionSkin(championId, skinId);
      onAccountUpdated(res.profile);
      setToast(skinId ? `✨ 已装备皮肤！下一局战场即时生效` : `已恢复默认外观`);
    });

  const handleBuyArena = (arenaId: string, arenaName: string) =>
    runAction(async () => {
      const res = await onlineClient.buyArenaScene(arenaId);
      onAccountUpdated(res.profile);
      setJustBoughtArena({ id: arenaId, name: arenaName });
      setToast(`🎉 购买【${arenaName}】成功！已存入背包，点击即可立即使用`);
    });

  const handleEquipArena = (arenaId: string, arenaName: string) =>
    runAction(async () => {
      const res = await onlineClient.equipArenaScene(arenaId);
      onAccountUpdated(res.profile);
      setToast(`✨ 已切换棋盘场景为【${arenaName}】！`);
    });

  const handleRedeemCdk = () =>
    runAction(async () => {
      const res = await onlineClient.redeemCdk(cdkInput);
      onAccountUpdated(res.profile);
      setCdkInput('');
      setToast(
        `🎁 兑换【${res.cdk.label}】成功！+${res.cdk.rewardVouchers}星券 +${res.cdk.rewardGold}星币 +${res.cdk.rewardShards}碎片 +${res.cdk.rewardPacks}包`,
      );
    });

  const handleCreateOrder = (tierId?: string) =>
    runAction(async () => {
      const res = await onlineClient.createRechargeOrder(tierId, tierId ? undefined : Number(customUsdt));
      setActiveOrder(res.order);
      setToast(`💎 订单 ${res.order.id} 已生成，请严格按 ${res.order.exactUsdt.toFixed(3)} USDT 转账！`);
    });

  const handleCopy = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text).then(() => setToast(`📋 已复制${label}：${text}`));
  };

  const hasMonthlyCard = Boolean(account.vipActive || account.svipActive);
  const signInDay = Math.max(0, account.signInStreak ?? 0);
  const vouchers = account.vouchers ?? 0;
  const shards = account.shards ?? 0;
  const packs = account.summonPacks ?? 0;
  const rate = billingInfo?.usdtToVouchersRate ?? 70;

  const inspectSpec = LITTLE_LEGEND_MAP[inspectLegendId] ?? LITTLE_LEGENDS[0];
  const inspectOwned = ownedLegends[inspectSpec.id];
  const inspectRarityMeta = LITTLE_LEGEND_RARITY_META[inspectSpec.rarity];
  const inspectNeededNext = inspectOwned ? getCopiesNeededForNextStar(inspectOwned.star) : 0;
  const inspectStarUpCost =
    inspectOwned && inspectOwned.star < 3
      ? Math.max(1, inspectNeededNext - inspectOwned.copies) * inspectRarityMeta.craftShards
      : 0;
  const isInspectEquipped = account.littleLegendId === inspectSpec.id;

  const currentCeremonyDrops = ceremonyPacks ? ceremonyPacks[ceremonyPackIdx] ?? [] : [];
  const highestDropRarity: LittleLegendRarity = currentCeremonyDrops.reduce<LittleLegendRarity>(
    (best, d) => (RARITY_RANK[d.rarity] > RARITY_RANK[best] ? d.rarity : best),
    'common',
  );
  const highestDropColor = LITTLE_LEGEND_RARITY_META[highestDropRarity].color;
  const allFlipped = flippedIndices.every(Boolean);

  return (
    <div className="sv-backdrop" onClick={onClose}>
      <div className="sv-modal" onClick={(e) => e.stopPropagation()}>
        {/* Top Header & Wallet Strip */}
        <header className="sv-header">
          <div className="sv-title-group">
            <h2>✦ 星穹藏品室 & 商业中心</h2>
            <div className="sv-wallet-strip">
              <span
                className="sv-wallet-pill is-vouchers"
                onClick={() => setTab('recharge')}
                title={`星券余额：${vouchers.toLocaleString()}（点击前往充值）`}
              >
                💎 星券{' '}
                <strong>
                  {vouchers < 1000
                    ? vouchers
                    : `${(Math.floor((vouchers / 1000) * 100) / 100).toFixed(2).replace(/\.?0+$/, '')}k`}
                </strong>{' '}
                <em>+</em>
              </span>
              <span className="sv-wallet-pill is-packs" onClick={() => setTab('legends')}>
                🎁 盲盒 <strong>{packs}</strong>
              </span>
              <span className="sv-wallet-pill is-shards" onClick={() => setTab('legends')}>
                ✨ 碎片 <strong>{shards}</strong>
              </span>
              <span className="sv-wallet-pill is-gold">
                🪙 星币 <strong>{account.goldCoins ?? 0}</strong>
              </span>
            </div>
          </div>
          <button type="button" className="sv-close-btn" onClick={onClose} aria-label="关闭窗口">
            ✕
          </button>
        </header>

        {/* Navigation Tabs */}
        <nav className="sv-tabs">
          <button type="button" className={tab === 'legends' ? 'active' : ''} onClick={() => setTab('legends')}>
            🐾 小小英雄图鉴 {packs > 0 && <em className="sv-dot">{packs}</em>}
          </button>
          <button type="button" className={tab === 'backpack' ? 'active' : ''} onClick={() => setTab('backpack')}>
            🎒 我的背包 {packs + (account.renameCards ?? 0) > 0 && <em className="sv-dot">{packs + (account.renameCards ?? 0)}</em>}
          </button>
          <button type="button" className={tab === 'vip_shop' ? 'active' : ''} onClick={() => setTab('vip_shop')}>
            🛒 商城 {(account.canClaimVipDaily || account.canClaimSvipDaily) && <em className="sv-dot">领</em>}
          </button>
          <button type="button" className={tab === 'skins' ? 'active' : ''} onClick={() => setTab('skins')}>
            🎨 英雄皮肤 ({ownedSkins.size}/{CHAMPION_SKINS.length})
          </button>
          <button type="button" className={tab === 'signin' ? 'active' : ''} onClick={() => setTab('signin')}>
            📅 签到 {(account.canSignInToday || account.canClaimVipSignInToday) && <em className="sv-dot">!</em>}
          </button>
          <button type="button" className={tab === 'recharge' ? 'active' : ''} onClick={() => setTab('recharge')}>
            💎 星券充值 {!account.firstTopUpClaimed && <em className="sv-dot">双倍</em>}
          </button>
          <button type="button" className={tab === 'rank_rules' ? 'active' : ''} onClick={() => setTab('rank_rules')}>
            🏆 排位段位
          </button>
        </nav>

        {toast && <div className="sv-toast">{toast}</div>}

        <div className="sv-body">
          {/* ==================== TAB 1: JINCHANCHAN-STYLE 3D COLLECTION ROOM & BLIND-BOX GACHA ==================== */}
          {tab === 'legends' && (
            <div className="sv-collection-layout">
              {/* LEFT PANE: Live Interactive 3D Rotating Showcase Stage + Blind-Box Summon Dock */}
              <aside className="sv-stage-pane" style={{ borderColor: `${inspectRarityMeta.color}66` }}>
                <div className="sv-stage-header">
                  <span className="sv-stage-rarity-pill" style={{ color: inspectRarityMeta.color, borderColor: inspectRarityMeta.color }}>
                    {inspectRarityMeta.badge}
                  </span>
                  <span className="sv-stage-owned-tag">
                    {inspectOwned ? `已拥有 · ${'★'.repeat(inspectOwned.star)}` : '未解锁'}
                  </span>
                </div>

                {/* Live 3D Babylon.js Model Showcase (Pure-Black Mystery Silhouette when Locked!) */}
                <div
                  className={`sv-stage-canvas-wrap ${!inspectOwned ? 'is-mystery-locked' : ''}`}
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${inspectOwned ? inspectSpec.auraHex + '33' : 'rgba(15,23,42,0.85)'} 0%, rgba(7,14,28,0.95) 72%)`,
                  }}
                >
                  <div className={!inspectOwned ? 'sv-silhouette-mask' : ''}>
                    <LittleLegendStage3D speciesId={inspectSpec.id} star={previewStar} height={245} />
                  </div>
                  {!inspectOwned && (
                    <div className="sv-mystery-overlay">
                      <span>🔒 未解锁神秘形态</span>
                      <em>开启盲盒或碎片合成后揭晓真容</em>
                    </div>
                  )}
                  <div className="sv-stage-star-tabs">
                    {([1, 2, 3] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={previewStar === st ? 'active' : ''}
                        onClick={() => setPreviewStar(st)}
                      >
                        {'★'.repeat(st)} {inspectSpec.starTitles[st - 1]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sv-stage-meta">
                  <h3>{inspectSpec.name}</h3>
                  <p>{inspectSpec.lore}</p>
                  {inspectOwned && inspectOwned.star < 3 && (
                    <div className="sv-stage-prog">
                      三合一升星进度：<strong>{inspectOwned.copies} / {inspectNeededNext}</strong> 本体（再获 {inspectNeededNext - inspectOwned.copies} 只自动升 {inspectOwned.star + 1}★）
                    </div>
                  )}
                </div>

                <div className="sv-stage-actions">
                  {inspectOwned ? (
                    <>
                      <button
                        type="button"
                        className={isInspectEquipped ? 'sv-btn-equipped' : 'sv-btn-gold'}
                        disabled={busy || isInspectEquipped}
                        onClick={() => onSelectLittleLegend(inspectSpec.id)}
                      >
                        {isInspectEquipped ? '✓ 当前出战中' : '设为大厅与战场出战'}
                      </button>
                      {inspectOwned.star < 3 && (
                        <button
                          type="button"
                          className="sv-btn-epic"
                          disabled={busy || shards < inspectStarUpCost}
                          onClick={() => handleStarUpLegend(inspectSpec.id)}
                        >
                          ⭐ 升至 {inspectOwned.star + 1}★（{inspectStarUpCost}碎片）
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      className="sv-btn-gold"
                      disabled={busy || shards < inspectRarityMeta.craftShards}
                      onClick={() => handleCraftLegend(inspectSpec.id)}
                    >
                      ✨ 消耗 {inspectRarityMeta.craftShards} 星灵碎片合成 1★
                    </button>
                  )}
                </div>

                {/* AAA Celestial Blind-Box Dock */}
                <div className="sv-blindbox-dock">
                  <img
                    className="sv-blindbox-thumb"
                    src="/assets/images/summon-pack-box.jpg"
                    alt="星穹召唤盲盒"
                  />
                  <div className="sv-blindbox-copy">
                    <strong>星穹小小英雄盲盒（持有 {packs} 个）</strong>
                    <span>
                      每包 5 件 · 距小保底 {Math.max(1, 5 - pity.packsSinceLegend)} 包 · 传说保底 {Math.max(1, 50 - pity.packsSinceLegendary)} 包
                    </span>
                    <div className="sv-blindbox-btns">
                      <button
                        type="button"
                        className="sv-btn-gold"
                        disabled={busy || packs < 1}
                        onClick={() => handleOpenPacks(1)}
                      >
                        🎁 开启 1 个盲盒
                      </button>
                      <button
                        type="button"
                        className="sv-btn-epic"
                        disabled={busy || packs < 5}
                        onClick={() => handleOpenPacks(5)}
                      >
                        ✨ 五连开盲盒
                      </button>
                    </div>
                  </div>
                </div>
              </aside>

              {/* RIGHT PANE: Real 3D Portrait Collection Grid */}
              <section className="sv-grid-pane">
                <div className="sv-filter-bar">
                  <button
                    type="button"
                    className={rarityFilter === 'all' ? 'active' : ''}
                    onClick={() => setRarityFilter('all')}
                  >
                    全部图鉴 ({Object.keys(ownedLegends).length}/{LITTLE_LEGENDS.length})
                  </button>
                  {LITTLE_LEGEND_RARITY_ORDER.map((r) => {
                    const meta = LITTLE_LEGEND_RARITY_META[r];
                    const cnt = LITTLE_LEGENDS.filter((l) => l.rarity === r).length;
                    return (
                      <button
                        key={r}
                        type="button"
                        className={rarityFilter === r ? 'active' : ''}
                        style={{ color: meta.color }}
                        onClick={() => setRarityFilter(r)}
                      >
                        {meta.label} ({cnt})
                      </button>
                    );
                  })}
                </div>

                <div className="sv-legends-grid-aaa">
                  {filteredLegends.map((l) => {
                    const owned = ownedLegends[l.id];
                    const rMeta = LITTLE_LEGEND_RARITY_META[l.rarity];
                    const isSelected = inspectSpec.id === l.id;
                    const isEquipped = account.littleLegendId === l.id;
                    const cardStar: 1 | 2 | 3 = owned?.star ?? 1;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        className={`sv-legend-tile ${owned ? 'owned' : 'locked'} ${isSelected ? 'selected' : ''} ${isEquipped ? 'equipped' : ''}`}
                        style={{
                          borderColor: isSelected ? '#ffd866' : owned ? rMeta.color : 'rgba(148,163,184,0.22)',
                          boxShadow: isSelected ? `0 0 20px ${rMeta.glow}` : undefined,
                        }}
                        onClick={() => {
                          setInspectLegendId(l.id);
                          setPreviewStar(owned?.star ?? 1);
                        }}
                      >
                        <div className="sv-tile-top">
                          <span className="sv-tile-rarity" style={{ color: rMeta.color }}>
                            {rMeta.label}
                          </span>
                          <span className="sv-tile-stars">
                            {owned ? '★'.repeat(owned.star) : '🔒'}
                          </span>
                        </div>
                        <div
                          className={`sv-tile-portrait-wrap ${!owned ? 'sv-tile-mystery' : ''}`}
                          style={{
                            background: `radial-gradient(circle at 50% 55%, ${owned ? l.auraHex + '44' : 'rgba(30,41,59,0.55)'}, rgba(8,14,28,0.92) 76%)`,
                          }}
                        >
                          <LittleLegendPortraitImg speciesId={l.id} star={cardStar} alt={l.name} />
                          {!owned && <span className="sv-tile-mystery-q">?</span>}
                          {isEquipped && <span className="sv-tile-equipped-tag">出战中</span>}
                        </div>
                        <strong className="sv-tile-name">{l.name}</strong>
                        <span className="sv-tile-sub">
                          {owned ? l.starTitles[owned.star - 1] : `${rMeta.craftShards} 碎片解锁`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ==================== TAB 1.5: PLAYER BACKPACK (DOUBLE-CLICK TO USE!) ==================== */}
          {tab === 'backpack' && (() => {
            const bagItems = [
              {
                id: 'item_summon_pack',
                name: '星穹召唤盲盒',
                qty: packs,
                rarityColor: '#fbbf24',
                rarityLabel: '传说盲盒',
                img: '/assets/images/summon-pack-box.jpg',
                actionLabel: '开启 1 个盲盒',
                hint: '双击图标立即开启盲盒仪式（每包 5 件）',
                onUse: () => void handleOpenPacks(1),
                canUse: packs > 0,
              },
              {
                id: 'item_rename_card',
                name: '星穹改名卡',
                qty: account.renameCards ?? 0,
                rarityColor: '#c084fc',
                rarityLabel: '史诗道具',
                img: '/assets/images/avatar-starter-crest.jpg',
                actionLabel: '前往修改昵称',
                hint: '双击前往个人中心使用改名卡修改昵称',
                onUse: () => {
                  if (onOpenProfile) onOpenProfile();
                  else setToast('请点击右上角头像进入个人中心使用改名卡');
                },
                canUse: (account.renameCards ?? 0) > 0,
              },
              {
                id: 'item_star_shards',
                name: '星灵碎片',
                qty: shards,
                rarityColor: '#38bdf8',
                rarityLabel: '稀有材料',
                img: '',
                actionLabel: '前往图鉴合成/升星',
                hint: '双击前往小小英雄图鉴合成或升星',
                onUse: () => setTab('legends'),
                canUse: shards > 0,
              },
              {
                id: 'item_vouchers',
                name: '星券',
                qty: vouchers,
                rarityColor: '#fde047',
                rarityLabel: '尊享点券',
                img: '',
                actionLabel: '前往商城选购',
                hint: '双击前往星穹商城选购盲盒、皮肤与月卡',
                onUse: () => setTab('vip_shop'),
                canUse: true,
              },
              {
                id: 'item_gold',
                name: '星币',
                qty: account.goldCoins ?? 0,
                rarityColor: '#4ade80',
                rarityLabel: '活跃货币',
                img: '',
                actionLabel: '前往商城',
                hint: '对局与签到产出的星币资产',
                onUse: () => setTab('vip_shop'),
                canUse: true,
              },
              ...ARENA_SCENES.filter((ar) => ownedArenas.has(ar.id) || ar.priceVouchers === 0).map((ar) => {
                const isEquipped = equippedArenaId === ar.id;
                return {
                  id: `arena_${ar.id}`,
                  name: ar.name,
                  qty: 1,
                  rarityColor: ar.rarity === 'legendary' ? '#f59e0b' : ar.rarity === 'epic' ? '#c084fc' : '#38bdf8',
                  rarityLabel: isEquipped ? '棋盘场景 · 使用中' : '3D 棋盘场景',
                  img: ar.bgImage,
                  actionLabel: isEquipped ? '✓ 当前使用中' : '🏟️ 立即使用此棋盘',
                  hint: `${ar.tagline}（双击或点击下方按钮立即切换 3D 战场与全景场景）`,
                  onUse: () => {
                    if (!isEquipped) void handleEquipArena(ar.id, ar.name);
                  },
                  canUse: !isEquipped,
                };
              }),
            ].filter((it) => it.qty > 0);
            const activeBag = bagItems.find((b) => b.id === selectedBagId) ?? bagItems[0] ?? null;
            const emptySlots = Math.max(0, 15 - bagItems.length);
            return (
              <div className="sv-bag-layout">
                <div className="sv-bag-grid-pane">
                  <div className="sv-bag-tip">💡 提示：双击背包内任意消耗品/盲盒图标即可直接使用！</div>
                  <div className="sv-bag-grid">
                    {bagItems.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        className={`sv-bag-slot ${activeBag?.id === it.id ? 'selected' : ''}`}
                        style={{ borderColor: activeBag?.id === it.id ? '#ffd866' : `${it.rarityColor}66` }}
                        onClick={() => setSelectedBagId(it.id)}
                        onDoubleClick={() => {
                          if (it.canUse) it.onUse();
                        }}
                      >
                        <div className="sv-bag-art">
                          {it.img ? (
                            <img src={it.img} alt={it.name} />
                          ) : (
                            <StarShardCrystalSvg color={it.rarityColor} size={58} />
                          )}
                          <span className="sv-bag-qty">×{it.qty}</span>
                        </div>
                        <strong>{it.name}</strong>
                      </button>
                    ))}
                    {Array.from({ length: emptySlots }).map((_, i) => (
                      <div key={`empty_${i}`} className="sv-bag-slot placeholder" />
                    ))}
                  </div>
                </div>

                {activeBag ? (
                  <aside className="sv-bag-detail" style={{ borderColor: `${activeBag.rarityColor}66` }}>
                    <span className="sv-stage-rarity-pill" style={{ color: activeBag.rarityColor, borderColor: activeBag.rarityColor }}>
                      {activeBag.rarityLabel}
                    </span>
                    <div className="sv-bag-detail-art">
                      {activeBag.img ? (
                        <img src={activeBag.img} alt={activeBag.name} />
                      ) : (
                        <StarShardCrystalSvg color={activeBag.rarityColor} size={96} />
                      )}
                    </div>
                    <h3>{activeBag.name}</h3>
                    <div className="sv-bag-detail-qty">当前持有：<strong>{activeBag.qty}</strong></div>
                    <p>{activeBag.hint}</p>
                    <button
                      type="button"
                      className="sv-btn-gold"
                      disabled={busy || !activeBag.canUse}
                      onClick={activeBag.onUse}
                    >
                      ✨ {activeBag.actionLabel}
                    </button>
                    {activeBag.id === 'item_summon_pack' && packs >= 5 && (
                      <button
                        type="button"
                        className="sv-btn-epic"
                        disabled={busy}
                        onClick={() => void handleOpenPacks(5)}
                      >
                        🎁 五连开启盲盒
                      </button>
                    )}
                  </aside>
                ) : (
                  <aside className="sv-bag-detail">
                    <h3>背包空空如也</h3>
                    <p>当前未持有任何道具，前往商城或参与每日签到即可获得丰厚盲盒与道具！</p>
                    <button type="button" className="sv-btn-gold" onClick={() => setTab('vip_shop')}>
                      🛍️ 前往星穹商城
                    </button>
                  </aside>
                )}
              </div>
            );
          })()}

          {/* ==================== TAB 2: UNIFIED TOP-FILTER AAA VISUAL MALL ==================== */}
          {tab === 'vip_shop' && (
            <div className="sv-mall-unified">
              {/* Unified Top Pill Filter Bar (matches Legends & Skins — zero left sidebar!) */}
              <div className="sv-filter-bar sv-mall-top-pills">
                <button type="button" className={mallCat === 'featured' ? 'active' : ''} onClick={() => setMallCat('featured')}>
                  🔥 精选热销
                </button>
                <button type="button" className={mallCat === 'vip' ? 'active' : ''} onClick={() => setMallCat('vip')}>
                  👑 特权月卡
                </button>
                <button type="button" className={mallCat === 'arenas' ? 'active' : ''} onClick={() => setMallCat('arenas')}>
                  🏟️ 棋盘场景
                </button>
                <button type="button" className={mallCat === 'items' ? 'active' : ''} onClick={() => setMallCat('items')}>
                  🎁 盲盒与道具
                </button>
              </div>

              <div className="sv-mall-stage">
                {/* Visual VIP / SVIP Hero Banners (Artwork-Driven, Zero Text Walls!) */}
                {(mallCat === 'featured' || mallCat === 'vip') && (
                  <div className="sv-mall-vip-grid">
                    {(['vip', 'svip'] as VipTierId[]).map((pid) => {
                      const plan = VIP_PLANS[pid];
                      const active = pid === 'vip' ? Boolean(account.vipActive) : Boolean(account.svipActive);
                      const daysLeft = pid === 'vip' ? account.vipDaysLeft ?? 0 : account.svipDaysLeft ?? 0;
                      const canClaim = pid === 'vip' ? Boolean(account.canClaimVipDaily) : Boolean(account.canClaimSvipDaily);
                      const bgArt =
                        pid === 'svip'
                          ? 'https://game.gtimg.cn/images/lol/act/img/skin/big266001.jpg'
                          : 'https://game.gtimg.cn/images/lol/act/img/skin/big99007.jpg';
                      return (
                        <div key={pid} className={`sv-mall-vip-hero is-${pid}`} style={{ borderColor: plan.color }}>
                          <img className="sv-mall-vip-bg" src={bgArt} alt={plan.name} />
                          <div className="sv-mall-vip-scrim" />
                          <div className="sv-mall-vip-content">
                            <div className="sv-mall-vip-top">
                              <span className="sv-vip-badge" style={{ background: plan.color }}>
                                {plan.badge} · ¥{plan.priceRmb}
                              </span>
                              {active && <span className="sv-vip-days">剩 {daysLeft} 天</span>}
                            </div>
                            <h3>{plan.name}</h3>
                            <div className="sv-mall-vip-chips">
                              <span>💎 立返 {plan.instantVouchers}</span>
                              <span>📅 每日 +{plan.dailyVouchers}</span>
                              <span>🪙 金币 +{plan.matchGoldBonusPct}%</span>
                              {pid === 'svip' && <span>🎁 赠 1 盲盒</span>}
                            </div>
                            <div className="sv-vip-actions">
                              <button
                                type="button"
                                className={pid === 'svip' ? 'sv-btn-epic' : 'sv-btn-gold'}
                                disabled={busy}
                                onClick={() => handleActivateVip(pid)}
                              >
                                {active ? `续费 · 💎${plan.priceVouchers}` : `立即开通 · 💎${plan.priceVouchers}`}
                              </button>
                              {active && (
                                <button
                                  type="button"
                                  className="sv-btn-outline"
                                  disabled={busy || !canClaim}
                                  onClick={() => handleClaimVipDaily(pid)}
                                >
                                  {canClaim ? `领今日 +${plan.dailyVouchers}` : '✓ 今日已领'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Studio-Grade 2.5D Illustrated Mythic Arena Scenes Shelf */}
                {(mallCat === 'featured' || mallCat === 'arenas') && (
                  <div className="sv-mall-arena-section">
                    <div className="sv-mall-section-head">
                      <span>🏟️ 典藏全景棋盘 · 专属原画世界与精绘战场</span>
                    </div>
                    {justBoughtArena && (
                      <div className="sv-arena-bought-guide">
                        <span>🎉 已购入【{justBoughtArena.name}】并存入背包！</span>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="sv-btn-gold"
                            disabled={busy}
                            onClick={() => {
                              const target = justBoughtArena;
                              setJustBoughtArena(null);
                              void handleEquipArena(target.id, target.name);
                            }}
                          >
                            ✨ 马上去使用
                          </button>
                          <button
                            type="button"
                            className="sv-btn-outline"
                            onClick={() => {
                              setSelectedBagId(`arena_${justBoughtArena.id}`);
                              setJustBoughtArena(null);
                              setTab('backpack');
                            }}
                          >
                            🎒 打开背包查看
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="sv-mall-arena-grid">
                      {ARENA_SCENES.filter((ar) => ar.priceVouchers > 0).map((ar) => {
                        const isOwned = ownedArenas.has(ar.id);
                        const isEquipped = equippedArenaId === ar.id;
                        const rarityLabel =
                          ar.rarity === 'legendary' ? '传说' : ar.rarity === 'epic' ? '史诗' : '稀有';
                        return (
                          <div
                            key={ar.id}
                            className={`sv-mall-card sv-arena-card ${isEquipped ? 'is-equipped' : ''}`}
                          >
                            <span className={`sv-mall-ribbon rarity-${ar.rarity}`}>
                              {isEquipped ? '使用中' : isOwned ? '已拥有' : rarityLabel}
                            </span>
                            <div className="sv-arena-preview">
                              <img
                                src={ar.bgImage}
                                alt={ar.name}
                                className="sv-arena-preview-img"
                                loading="eager"
                              />
                              <div className="sv-arena-preview-scrim" />
                            </div>
                            <strong>{ar.name}</strong>
                            <div className="sv-arena-tagline">{ar.tagline}</div>
                            {isOwned ? (
                              <button
                                type="button"
                                className={isEquipped ? 'sv-btn-outline' : 'sv-btn-epic'}
                                disabled={busy}
                                onClick={() => {
                                  setSelectedBagId(`arena_${ar.id}`);
                                  setTab('backpack');
                                }}
                              >
                                {isEquipped ? '✓ 使用中 · 背包管理' : '🎒 去背包使用'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="sv-btn-gold"
                                disabled={busy || vouchers < ar.priceVouchers}
                                onClick={() => handleBuyArena(ar.id, ar.name)}
                              >
                                💎 {ar.priceVouchers} 购买
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}


                {/* Visual Blind-Box & Rename Card Shelf */}
                {(mallCat === 'featured' || mallCat === 'items') && (
                  <div className="sv-mall-shelf">
                    {SUMMON_PACK_BUNDLES.map((b) => {
                      const qty = packQty[b.id] ?? 1;
                      return (
                        <div key={b.id} className="sv-mall-card">
                          {b.badge && <span className="sv-mall-ribbon">{b.badge}</span>}
                          <div className="sv-mall-card-art">
                            <img src="/assets/images/summon-pack-box.jpg" alt={b.name} />
                            <span className="sv-mall-count-tag">×{b.packCount * qty}</span>
                          </div>
                          <strong>{b.name}</strong>
                          <div className="sv-bundle-qty" style={{ justifyContent: 'center' }}>
                            <button
                              type="button"
                              onClick={() => setPackQty((p) => ({ ...p, [b.id]: Math.max(1, (p[b.id] ?? 1) - 1) }))}
                            >
                              -
                            </button>
                            <strong>{qty} 份</strong>
                            <button
                              type="button"
                              onClick={() => setPackQty((p) => ({ ...p, [b.id]: Math.min(20, (p[b.id] ?? 1) + 1) }))}
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            className="sv-btn-gold"
                            disabled={busy || vouchers < b.priceVouchers * qty}
                            onClick={() => handleBuyPacks(b.id)}
                          >
                            💎 {b.priceVouchers * qty}
                          </button>
                        </div>
                      );
                    })}

                    <div className="sv-mall-card">
                      <span className="sv-mall-ribbon">持有 {account.renameCards ?? 0}</span>
                      <div className="sv-mall-card-art">
                        <img src="/assets/images/avatar-starter-crest.jpg" alt="星穹改名卡" />
                        <span className="sv-mall-count-tag">改名卡</span>
                      </div>
                      <strong>星穹改名卡 ×1</strong>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>改名必需道具</div>
                      <button
                        type="button"
                        className="sv-btn-gold"
                        disabled={busy || vouchers < 99}
                        onClick={() =>
                          runAction(async () => {
                            const res = await onlineClient.buyRenameCard(1);
                            onAccountUpdated(res.profile);
                            setToast('🎫 购买【星穹改名卡】×1 成功！已存入背包');
                          })
                        }
                      >
                        💎 99
                      </button>
                    </div>
                  </div>
                )}

                <div className="sv-cdk-bar">
                  <span>🎁 礼包兑换码：</span>
                  <input
                    value={cdkInput}
                    onChange={(e) => setCdkInput(e.target.value)}
                    placeholder="输入兑换码（如 JINBUBU2026）"
                  />
                  <button type="button" className="sv-btn-gold" disabled={busy || !cdkInput.trim()} onClick={handleRedeemCdk}>
                    兑换
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: 16 3D CHAMPION SKINS ==================== */}
          {tab === 'skins' && (
            <div className="sv-skins-view">
              <div className="sv-filter-bar">
                {['all', '星穹至臻', '玉剑传说', '暗星侵蚀', '星能义体·霓虹'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={skinSeriesFilter === s ? 'active' : ''}
                    onClick={() => setSkinSeriesFilter(s)}
                  >
                    {s === 'all' ? '全部系列 (16)' : s}
                  </button>
                ))}
              </div>
              <div className="sv-skins-grid-aaa">
                {filteredSkins.map((skin) => {
                  const owned = ownedSkins.has(skin.id);
                  const equipped = equippedSkins[skin.championId] === skin.id;
                  return (
                    <div
                      key={skin.id}
                      className={`sv-skin-card-aaa ${equipped ? 'equipped' : ''}`}
                      style={{ borderColor: equipped ? '#ffd866' : `${skin.auraHex}99` }}
                    >
                      <div className="sv-skin-art-wrap">
                        <img
                          className="sv-skin-splash-img"
                          src={skin.splashUrl}
                          alt={skin.skinName}
                          loading="lazy"
                        />
                        <div className="sv-skin-art-scrim" />
                        <span className="sv-skin-series">{skin.series}</span>
                        <span className="sv-skin-champ">{skin.championName}</span>
                        {equipped && <span className="sv-skin-eq-badge">✓ 出战中</span>}
                      </div>
                      <div className="sv-skin-card-body">
                        <strong>{skin.skinName}</strong>
                        <div className="sv-skin-footer">
                          {owned ? (
                            <button
                              type="button"
                              className={equipped ? 'sv-mini-btn equipped' : 'sv-mini-btn primary'}
                              disabled={busy}
                              onClick={() => handleEquipSkin(skin.championId, equipped ? null : skin.id)}
                            >
                              {equipped ? '✓ 局内生效中（点击卸下）' : '装备到 3D 战场'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="sv-btn-gold"
                              disabled={busy || vouchers < skin.priceVouchers}
                              onClick={() => handleBuySkin(skin.id)}
                            >
                              💎 {skin.priceVouchers} 星券购买
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== TAB 4: AAA ILLUSTRATED 31-DAY SIGN-IN (CLICK TODAY'S TILE DIRECTLY!) ==================== */}
          {tab === 'signin' && (() => {
            const todayNum = (signInDay % 31) + 1;
            const pageRanges: Array<{ label: string; start: number; end: number }> = [
              { label: '第 1–7 天', start: 1, end: 7 },
              { label: '第 8–14 天', start: 8, end: 14 },
              { label: '第 15–21 天', start: 15, end: 21 },
              { label: '第 22–31 天', start: 22, end: 31 },
            ];
            const range = pageRanges[signInPage] ?? pageRanges[0];
            const pageDays = DUAL_SIGN_IN_REWARDS.filter((d) => d.day >= range.start && d.day <= range.end);
            const isExtendedPage = signInPage === 3;
            return (
              <div className="sv-signin-aaa">
                {/* Left Full-Bleed Champion Splash Art (Star Guardian Ahri) */}
                <div className="sv-signin-hero">
                  <img
                    src="https://game.gtimg.cn/images/lol/act/img/skin/big103015.jpg"
                    alt="星之守护者·九尾·灵狐"
                  />
                  <div className="sv-signin-hero-fade" />
                  <div className="sv-signin-hero-badge">
                    <span>✦ 31日星穹累计登录</span>
                    <strong>{hasMonthlyCard ? '👑 月卡双倍特权生效中' : '开通月卡 · 额外多领 300%'}</strong>
                  </div>
                </div>

                {/* Right Interactive Visual Calendar (Auto-Selects Today's Tile, Click Tile to Sign In!) */}
                <div className="sv-signin-right">
                  <div className="sv-signin-week-bar">
                    {pageRanges.map((pr, idx) => {
                      const hasToday = todayNum >= pr.start && todayNum <= pr.end && account.canSignInToday;
                      return (
                        <button
                          key={pr.label}
                          type="button"
                          className={signInPage === idx ? 'active' : ''}
                          onClick={() => setSignInPage(idx as 0 | 1 | 2 | 3)}
                        >
                          {pr.label} {hasToday && <em className="sv-dot">今日</em>}
                        </button>
                      );
                    })}
                  </div>

                  <div className={`sv-signin-grid-7 ${isExtendedPage ? 'is-ten-days' : ''}`}>
                    {pageDays.map((d) => {
                      const claimed = d.day <= signInDay;
                      const isToday = d.day === todayNum && account.canSignInToday;
                      const isMilestone = d.day === 7 || d.day === 14 || d.day === 21 || d.day === 28 || d.day === 31;
                      return (
                        <button
                          key={d.day}
                          type="button"
                          disabled={!isToday || busy}
                          onClick={() => {
                            if (isToday) void handleDailySignIn();
                          }}
                          className={`sv-day-tile ${claimed ? 'claimed' : ''} ${isToday ? 'today clickable' : ''} ${isMilestone && !isExtendedPage ? 'is-day7' : ''}`}
                          title={isToday ? '点击此格立即完成今日签到！' : d.label}
                        >
                          <div className="sv-day-title">
                            第{d.day}天 {isToday && <em className="sv-today-tap">点击签到</em>}
                          </div>
                          <div className="sv-day-visual">
                            {d.freePacks > 0 || d.vipExtraPacks > 0 ? (
                              <img src="/assets/images/summon-pack-box.jpg" alt="盲盒" className="sv-day-img" />
                            ) : (
                              <StarShardCrystalSvg color={isMilestone ? '#fbbf24' : '#38bdf8'} size={isExtendedPage ? 42 : 52} />
                            )}
                            <span className="sv-day-qty">
                              {d.freePacks > 0 ? `×${d.freePacks}` : `×${d.freeShards}`}
                            </span>
                          </div>
                          <div className="sv-day-label">
                            {d.freePacks > 0 ? '召唤盲盒' : `碎片 + ${d.freeGold}币`}
                          </div>
                          <div className={`sv-day-vip-chip ${hasMonthlyCard ? 'on' : ''}`}>
                            👑 {d.vipHighlight}
                          </div>
                          {claimed && <span className="sv-day-claimed-stamp">已领</span>}
                        </button>
                      );
                    })}
                  </div>

                  <div className="sv-signin-footer">
                    <div className="sv-signin-note">
                      累计已签 <strong>{signInDay} / 31</strong> 天 · 点击高亮的「第 {todayNum} 天」格子或右侧按钮即可领取
                    </div>
                    <div className="sv-signin-cta">
                      {!hasMonthlyCard && (
                        <button type="button" className="sv-btn-outline" onClick={() => setTab('vip_shop')}>
                          👑 开通月卡
                        </button>
                      )}
                      {account.canClaimVipSignInToday && (
                        <button type="button" className="sv-btn-epic" disabled={busy} onClick={handleClaimVipSignInBonus}>
                          补领月卡奖
                        </button>
                      )}
                      <button
                        type="button"
                        className="sv-btn-gold sv-signin-big-btn"
                        disabled={busy || !account.canSignInToday}
                        onClick={handleDailySignIn}
                      >
                        {account.canSignInToday ? `领取第 ${todayNum} 天` : '今日已签'}
                      </button>
                    </div>
                  </div>

                  {/* Full-Height Bottom Milestone Progress & VIP Comparison Strip (Eliminates Bottom Void!) */}
                  <div className="sv-signin-milestones">
                    <div className="svsm-head">
                      <span>🏆 本月累计签到里程碑</span>
                      <em>{signInDay} / 31 天进度 ({Math.round((signInDay / 31) * 100)}%)</em>
                    </div>
                    <div className="svsm-track">
                      <div className="svsm-fill" style={{ width: `${Math.min(100, (signInDay / 31) * 100)}%` }} />
                    </div>
                    <div className="svsm-nodes">
                      {[
                        { day: 3, reward: '盲盒 ×1', icon: '📦' },
                        { day: 7, reward: '星穹盲盒 + 碎片', icon: '🎁' },
                        { day: 14, reward: '史诗碎片 ×20', icon: '💎' },
                        { day: 21, reward: '盲盒 ×2', icon: '✨' },
                        { day: 31, reward: '传说保底大奖', icon: '👑' },
                      ].map((m) => {
                        const reached = signInDay >= m.day;
                        return (
                          <div key={m.day} className={`svsm-node ${reached ? 'reached' : ''}`}>
                            <span className="svsm-ico">{m.icon}</span>
                            <strong>第{m.day}天</strong>
                            <span>{m.reward}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== TAB 5: TRC20 USDT RECHARGE ==================== */}
          {tab === 'recharge' && (
            <div className="sv-recharge-view">
              {!account.firstTopUpClaimed && (
                <div className="sv-first-topup-banner">
                  <span>🎁 首充超级豪礼：</span>
                  <strong>{FIRST_TOPUP_BONUS.description}</strong>
                </div>
              )}

              <div className="sv-rate-bar">
                <span>
                  当前官方汇率：<strong>1 USDT (TRC20) = {rate} 星券</strong>（小数点后 3 位自动识别秒到账）
                </span>
                <span className={billingInfo?.channelReady ? 'sv-ch-ok' : 'sv-ch-warn'}>
                  {billingInfo?.channelReady ? '● 波场 TRC20 自动收银通道正常' : '● 充值通道维护中，请稍后再试'}
                </span>
              </div>

              {activeOrder && activeOrder.status === 'pending' ? (
                <div className="sv-order-pay-box">
                  <div className="sv-order-left">
                    <h4>💳 请向以下波场 TRC20 地址转账</h4>
                    <div className="sv-pay-amount">
                      <span>请务必精确转账：</span>
                      <strong>{activeOrder.exactUsdt.toFixed(3)} USDT</strong>
                      <button
                        type="button"
                        className="sv-mini-btn primary"
                        onClick={() => handleCopy(activeOrder.exactUsdt.toFixed(3), '精确金额')}
                      >
                        复制金额
                      </button>
                    </div>
                    <div className="sv-pay-addr">
                      <code>{activeOrder.walletAddress}</code>
                      <button
                        type="button"
                        className="sv-mini-btn gold"
                        onClick={() => handleCopy(activeOrder.walletAddress, 'TRC20 地址')}
                      >
                        复制地址
                      </button>
                    </div>
                    <p className="sv-pay-warn">
                      ⚠️ 仅支持 <strong>波场 TRON (TRC20) 官方 USDT</strong>！请保证<strong>实际到账金额</strong>与{' '}
                      <strong>{activeOrder.exactUsdt.toFixed(3)}</strong> 完全一致（若从交易所提现，请额外加上交易所手续费；推荐使用 TronLink / OKX Web3 / TP 钱包直转）。
                    </p>
                    <div className="sv-pay-meta">
                      <span>订单号：{activeOrder.id}</span>
                      <span>预计到账：+{activeOrder.expectedVouchers + activeOrder.bonusVouchers} 星券</span>
                      <span>
                        剩余有效时间：{Math.floor(countdownSec / 60)}分{String(countdownSec % 60).padStart(2, '0')}秒
                      </span>
                    </div>
                    <div className="sv-pay-actions">
                      <button
                        type="button"
                        className="sv-btn-gold"
                        disabled={busy}
                        onClick={() =>
                          runAction(async () => {
                            const res = await onlineClient.pollRechargeOrder(activeOrder.id);
                            setActiveOrder(res.order);
                            if (res.order.status === 'paid' && res.profile) {
                              onAccountUpdated(res.profile);
                              setToast(`🎉 已核验到账 +${res.order.creditedVouchers} 星券！`);
                            } else {
                              setToast('⏳ 暂未检测到固化到账，链上确认通常需 15–60 秒，系统每 5 秒自动为您查询…');
                            }
                          })
                        }
                      >
                        🔄 我已转账，立即查账
                      </button>
                      <button type="button" className="sv-btn-outline" onClick={() => setActiveOrder(null)}>
                        切换其他档位
                      </button>
                    </div>
                  </div>
                  <div className="sv-order-qr">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(activeOrder.walletAddress)}`}
                      alt="TRC20收款二维码"
                    />
                    <span>扫码获取 TRC20 收款地址</span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="sv-tiers-grid">
                    {RECHARGE_TIERS.map((t) => {
                      const baseV = t.usdtAmount * rate;
                      return (
                        <div key={t.id} className={`sv-tier-card ${t.recommended ? 'rec' : ''}`}>
                          {t.badge && <span className="sv-tier-badge">{t.badge}</span>}
                          <div className="sv-tier-usdt">{t.usdtAmount} USDT</div>
                          <div className="sv-tier-vouchers">
                            💎 {baseV} 星券 {t.bonusVouchers > 0 && <em>+{t.bonusVouchers} 赠</em>}
                          </div>
                          <button
                            type="button"
                            className="sv-btn-gold"
                            disabled={busy}
                            onClick={() => handleCreateOrder(t.id)}
                          >
                            TRC20 充值
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="sv-custom-usdt">
                    <span>自定义金额（USDT）：</span>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={customUsdt}
                      onChange={(e) => setCustomUsdt(e.target.value)}
                    />
                    <span>≈ {Math.max(0, Math.round(Number(customUsdt || 0) * rate))} 星券</span>
                    <button type="button" className="sv-btn-outline" disabled={busy} onClick={() => handleCreateOrder()}>
                      创建自定义订单
                    </button>
                  </div>

                  {/* Open-Core Founder Sponsor & Instant CDK Redemption Card */}
                  <div className="sv-sponsor-card">
                    <div className="sv-sponsor-head">
                      <div>
                        <h4>🌟 星穹创始者赞助 & 礼包兑换</h4>
                        <p>支持独立开源引擎长久运营，赞助后凭专属兑换码秒领星券、盲盒与限定称号</p>
                      </div>
                      <div className="sv-sponsor-links">
                        <a
                          href={COMMUNITY_LINKS.afdianUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sv-sponsor-link is-afdian"
                        >
                          ⚡ 爱发电赞助
                        </a>
                        <a
                          href={COMMUNITY_LINKS.kofiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sv-sponsor-link is-kofi"
                        >
                          ☕ Ko-fi
                        </a>
                        <a
                          href={COMMUNITY_LINKS.telegramSupportUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sv-sponsor-link is-tg-support"
                        >
                          💬 客服 {COMMUNITY_LINKS.telegramSupportHandle}
                        </a>
                        <a
                          href={COMMUNITY_LINKS.telegramGroup}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sv-sponsor-link is-tg-group"
                        >
                          ✈️ 官方玩家大群
                        </a>
                      </div>
                    </div>
                    <div className="sv-sponsor-cdk-row">
                      <input
                        type="text"
                        placeholder="输入创始者赞助码 / 活动兑换码（如 BOBO-FOUNDER-XXXX）"
                        value={sponsorCdk}
                        onChange={(e) => setSponsorCdk(e.target.value.toUpperCase())}
                        maxLength={48}
                      />
                      <button
                        type="button"
                        className="sv-btn-gold"
                        disabled={busy || !sponsorCdk.trim()}
                        onClick={() =>
                          runAction(async () => {
                            const res = await onlineClient.redeemCdk(sponsorCdk.trim());
                            onAccountUpdated(res.profile);
                            setSponsorCdk('');
                            const parts: string[] = [];
                            if (res.cdk.rewardVouchers > 0) parts.push(`+${res.cdk.rewardVouchers} 星券`);
                            if (res.cdk.rewardShards > 0) parts.push(`+${res.cdk.rewardShards} 碎片`);
                            if (res.cdk.rewardPacks > 0) parts.push(`+${res.cdk.rewardPacks} 盲盒`);
                            setToast(`🎉 兑换成功「${res.cdk.label}」：${parts.join(' / ') || '奖励已到账'}！`);
                          })
                        }
                      >
                        🎁 立即兑换
                      </button>
                    </div>
                  </div>
                </>
              )}

              {billingInfo && billingInfo.orders.length > 0 && (
                <div className="sv-order-history">
                  <h4>最近充值记录</h4>
                  <div className="sv-oh-list">
                    {billingInfo.orders.slice(0, 6).map((o) => (
                      <div key={o.id} className="sv-oh-row">
                        <span>{o.id}</span>
                        <strong>{o.exactUsdt.toFixed(3)} USDT</strong>
                        <span>+{o.creditedVouchers ?? o.expectedVouchers + o.bonusVouchers} 星券</span>
                        <span className={`sv-oh-st st-${o.status}`}>
                          {o.status === 'paid' ? '✓ 已到账' : o.status === 'pending' ? '⏳ 待支付' : '已失效'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 6: AUTHENTIC JINCHANCHAN RANKED RULES ==================== */}
          {tab === 'rank_rules' && (
            <div className="sv-rank-view">
              <div className="sv-rank-hero">
                <div>
                  <span className="sv-rank-cur-icon">{account.rank.icon}</span>
                  <div>
                    <strong style={{ color: account.rank.color }}>
                      当前段位：{account.rank.tierName} {account.rank.division} ({account.rank.lp} 胜点)
                    </strong>
                    <p>
                      历史最高分：{account.peakElo ?? account.elo} Elo · 胜场：{account.wins} · 前四：{account.top4}
                    </p>
                  </div>
                </div>
                <div className="sv-rank-protections">
                  <span>🛡️ 大段位 0 胜点不掉段保护（青铜IV~超凡大师）</span>
                  <span>🛡️ 小段位 0 胜点首次落败缓冲保护</span>
                  <span>⚔️ 排位前四必加 ≥10 LP，后四必扣 ≥10 LP</span>
                </div>
              </div>
              <div className="sv-rank-tiers-grid">
                {RANK_TIERS.map((t) => (
                  <div
                    key={t.tierId}
                    className={`sv-rt-card ${account.rank.tierName === t.tierName ? 'current' : ''}`}
                    style={{ borderColor: t.color }}
                  >
                    <div className="sv-rt-top">
                      <span>{t.icon}</span>
                      <strong style={{ color: t.color }}>{t.tierName}</strong>
                      <em>{t.hasDivisions ? 'IV ~ I (每段100胜点)' : `${t.minElo - 2800}+ 胜点`}</em>
                    </div>
                    <p className="sv-rt-reward">赛季奖励：{t.seasonRewardDesc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ==================== AAA BLIND-BOX OPENING CEREMONY OVERLAY ==================== */}
        {ceremonyPacks && (
          <div className="sv-ceremony-overlay">
            <div
              className={`sv-ceremony-bg stage-${ceremonyStage}`}
              style={{ '--burst-color': highestDropColor } as React.CSSProperties}
            />

            {ceremonyStage !== 'reveal' ? (
              <div className={`sv-ceremony-egg-stage stage-${ceremonyStage}`}>
                <div className="sv-ceremony-ring r1" style={{ borderColor: highestDropColor }} />
                <div className="sv-ceremony-ring r2" style={{ borderColor: highestDropColor }} />
                <img
                  className="sv-ceremony-egg-img"
                  src="/assets/images/summon-pack-box.jpg"
                  alt="星穹召唤盲盒破封中"
                />
                <div className="sv-ceremony-burst-flash" style={{ background: `radial-gradient(circle, #ffffff, ${highestDropColor}, transparent 72%)` }} />
                <p className="sv-ceremony-caption">
                  {ceremonyStage === 'charging' ? '✦ 星穹灵力汇聚中，盲盒即将破封…' : '⚡ 封印破碎！星穹降临！'}
                </p>
              </div>
            ) : (
              <div className="sv-ceremony-reveal-stage">
                <div className="sv-ceremony-head">
                  <h3>
                    ✨ 星穹召唤盲盒 · 第 {ceremonyPackIdx + 1} / {ceremonyPacks.length} 包
                  </h3>
                  <p>点击下方任意封印卡牌逐张翻开，感受每一张惊喜揭晓！</p>
                </div>

                <div className="sv-ceremony-cards-row">
                  {currentCeremonyDrops.map((drop, idx) => {
                    const flipped = flippedIndices[idx];
                    const rMeta = LITTLE_LEGEND_RARITY_META[drop.rarity];
                    const isHigh = drop.rarity === 'epic' || drop.rarity === 'legendary';
                    return (
                      <div
                        key={idx}
                        className={`sv-flip-card ${flipped ? 'flipped' : ''} ${isHigh ? 'is-high-rarity' : ''}`}
                        style={{ '--card-glow': rMeta.color } as React.CSSProperties}
                        onClick={() => handleFlipCard(idx)}
                      >
                        <div className="sv-flip-inner">
                          {/* Card Back (Unrevealed Blind Box) */}
                          <div className="sv-flip-back" style={{ borderColor: rMeta.color }}>
                            <img
                              src="/assets/images/summon-pack-box.jpg"
                              alt="待翻开"
                              className="sv-flip-back-art"
                            />
                            <span className="sv-flip-back-hint">点击翻开</span>
                          </div>

                          {/* Card Front (Real 3D Portrait or Star Shard Crystal) */}
                          <div className="sv-flip-front" style={{ borderColor: rMeta.color }}>
                            <span className="sv-flip-rarity" style={{ color: rMeta.color }}>
                              {rMeta.badge}
                            </span>
                            {drop.kind === 'legend' && drop.speciesId ? (
                              <>
                                <div className="sv-flip-portrait">
                                  <LittleLegendPortraitImg
                                    speciesId={drop.speciesId}
                                    star={drop.autoStarredUpTo ?? 1}
                                    alt={drop.speciesName || '小小英雄'}
                                  />
                                </div>
                                <strong className="sv-flip-name">{drop.speciesName}</strong>
                                <span className="sv-flip-tag is-legend">
                                  {drop.isNew
                                    ? '✦ 新解锁整卡!'
                                    : drop.autoStarredUpTo
                                      ? `⭐ 自动三合一升 ${drop.autoStarredUpTo}★!`
                                      : drop.convertedToShards
                                        ? `满星转 +${drop.convertedToShards}碎片`
                                        : '本体 +1 (三合一升星)'}
                                </span>
                              </>
                            ) : (
                              <>
                                <div className="sv-flip-shard-wrap">
                                  <StarShardCrystalSvg color={rMeta.color} size={74} />
                                </div>
                                <strong className="sv-flip-name">星灵碎片 ×{drop.shardAmount}</strong>
                                <span className="sv-flip-tag">可用于合成/升星小小英雄</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="sv-ceremony-footer">
                  {!allFlipped && (
                    <button type="button" className="sv-btn-epic" onClick={handleCascadeFlipAll}>
                      ✨ 依次翻开全部卡牌
                    </button>
                  )}
                  {allFlipped && ceremonyPackIdx < ceremonyPacks.length - 1 && (
                    <button
                      type="button"
                      className="sv-btn-gold"
                      onClick={() => setCeremonyPackIdx((i) => i + 1)}
                    >
                      🎁 开启下一包（{ceremonyPackIdx + 2}/{ceremonyPacks.length}）→
                    </button>
                  )}
                  {allFlipped && ceremonyPackIdx >= ceremonyPacks.length - 1 && (
                    <button type="button" className="sv-btn-gold" onClick={() => setCeremonyPacks(null)}>
                      ✓ 收入藏品室
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
