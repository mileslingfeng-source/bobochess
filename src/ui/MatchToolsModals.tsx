import React, { useEffect, useMemo, useState } from 'react';
import type { ArenaThemeId } from '../game/ArenaBuilder';
import { BUYABLE_CHAMPIONS } from '../game/units';
import { ITEM_DEFINITIONS, type ItemId } from '../shared/data/items';
import { RECOMMENDED_COMPS, STARLIGHT_PORTALS } from '../shared/data/liveOpsCatalog';
import { evaluateSynergies, TRAIT_DEFINITIONS, type TraitId } from '../shared/data/synergies';
import type { AudioSettingsState } from '../game/SoundSystem';
import type { QualityPreset } from '../game/types';
import { getChampionArtUrls } from './ChampionCardArt';
import {
  GameIcon,
  StarlightPortalEmblemSvg,
  TraitVectorIcon,
  type GameIconName,
} from './GameVectorIcons';
import { ItemIconArt } from './ItemIconArt';

const getChampionArtUrl = (id: string) => getChampionArtUrls(id)[0] ?? '';

const COST_COLORS: Record<number, string> = {
  1: '#8e9eb4',
  2: '#35d18d',
  3: '#45a6ff',
  4: '#d96bff',
  5: '#ffbf3f',
};

export interface PortalRewardChip {
  icon: GameIconName;
  label: string;
  tone: 'gold' | 'prism' | 'cyan' | 'emerald' | 'rose';
}

const PORTAL_VISUAL_META: Record<
  string,
  { tagline: string; chips: PortalRewardChip[] }
> = {
  ornn_forge_portal: {
    tagline: '开局铸造专属奥恩神器',
    chips: [
      { icon: 'anvil', label: '奥恩神器 ×1', tone: 'gold' },
      { icon: 'sparkles', label: '三选一铁砧', tone: 'cyan' },
    ],
  },
  duplicator_blessing: {
    tagline: '极速追三与定向重铸起步',
    chips: [
      { icon: 'duplicator', label: '英雄复制器 ×1', tone: 'prism' },
      { icon: 'refresh', label: '重铸器 ×1', tone: 'cyan' },
    ],
  },
  golden_windfall: {
    tagline: '高额启动金极速滚雪球',
    chips: [
      { icon: 'gold', label: '+10 金币', tone: 'gold' },
      { icon: 'bag', label: '基础散件 ×1', tone: 'cyan' },
    ],
  },
  radiant_blessing: {
    tagline: '开局手握终极光明神装',
    chips: [
      { icon: 'sparkles', label: '光明武器 ×1', tone: 'prism' },
      { icon: 'crown', label: '三选一圣坛', tone: 'gold' },
    ],
  },
  scuttle_puddle: {
    tagline: '丰厚装备与经济爽局体验',
    chips: [
      { icon: 'bag', label: '基础散件 ×2', tone: 'emerald' },
      { icon: 'gold', label: '+6 金币', tone: 'gold' },
    ],
  },
  tactician_vitality: {
    tagline: '高容错血量与灵活拆装',
    chips: [
      { icon: 'heart', label: '初始生命 115', tone: 'rose' },
      { icon: 'remover', label: '拆卸器 ×1', tone: 'cyan' },
    ],
  },
  emblem_feast: {
    tagline: '开局定阵冲击棱彩大羁绊',
    chips: [
      { icon: 'tome', label: '阵营纹章 ×1', tone: 'prism' },
      { icon: 'gold', label: '+6 金币', tone: 'gold' },
    ],
  },
};

export function getItemRecommendedRoleMeta(itemId: ItemId): {
  icon: GameIconName;
  label: string;
} {
  const def = ITEM_DEFINITIONS[itemId];
  if (!def) return { icon: 'star', label: '全能神装' };
  if (def.category === 'emblem') return { icon: 'tome', label: '阵营转职' };
  const s = def.stats;
  const tankScore = (s.hp ?? 0) / 140 + (s.hpPercent ?? 0) * 20 + (s.armor ?? 0) / 15 + (s.mr ?? 0) / 15 + (s.durability ?? 0) * 18;
  const adScore = (s.ad ?? 0) / 12 + (s.asPercent ?? 0) * 10 + (s.critChance ?? 0) * 8;
  const apScore = (s.ap ?? 0) / 12 + (s.startMana ?? 0) / 12;
  if (tankScore >= adScore + 1.5 && tankScore >= apScore + 1.5) return { icon: 'shield', label: '前排坦克' };
  if (apScore >= adScore + 1.2 && apScore >= 2.2) return { icon: 'sparkles', label: '法系核心' };
  if (adScore >= apScore + 1.2 && adScore >= 2.2) return { icon: 'sword', label: '物理核心' };
  return { icon: 'star', label: '全能神装' };
}

export function getItemRecommendedRoleTag(itemId: ItemId): string {
  return getItemRecommendedRoleMeta(itemId).label;
}

export const PortalPickerModal = React.memo(function PortalPickerModal({
  portalIds,
  timerSeconds,
  onPick,
}: {
  portalIds: string[];
  timerSeconds?: number;
  onPick: (portalId: string) => void;
}) {
  const portals = useMemo(
    () =>
      portalIds
        .map((id) => STARLIGHT_PORTALS.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [portalIds],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const p = portals[Number(e.key) - 1];
        if (p) onPick(p.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [portals, onPick]);

  const secs = typeof timerSeconds === 'number' ? Math.max(0, Math.ceil(timerSeconds)) : 0;
  const timerPct = Math.max(0, Math.min(1, (timerSeconds ?? 0) / 15));
  const timerCircum = 2 * Math.PI * 19;

  return (
    <div className="sp-ceremony-backdrop" role="dialog" aria-label="开局星穹传送门">
      <div className="sp-ambient-rays" aria-hidden="true" />
      <div className="sp-ceremony-stage">
        {/* Ceremonial Floating Title Banner + Animated Circular Countdown Ring */}
        <div className="sp-ceremony-header">
          <div className="sp-title-wing left" aria-hidden="true" />
          <div className="sp-title-core">
            <span className="sp-title-sigil">
              <GameIcon name="portal" size={20} />
            </span>
            <div className="sp-title-stack">
              <h2>选择本局星穹传送门</h2>
              <div className="sp-hotkey-bar">
                <kbd>1</kbd>
                <kbd>2</kbd>
                <kbd>3</kbd>
                <span>投票开启 · 全员就绪同步揭晓</span>
              </div>
            </div>
            {secs > 0 && (
              <div className={`sp-timer-ring ${secs <= 4 ? 'is-urgent' : ''}`} title="剩余投票时间">
                <svg viewBox="0 0 44 44" aria-hidden="true">
                  <circle cx="22" cy="22" r="19" className="sp-tr-bg" />
                  <circle
                    cx="22"
                    cy="22"
                    r="19"
                    className="sp-tr-fg"
                    style={{
                      strokeDasharray: `${timerCircum}`,
                      strokeDashoffset: `${timerCircum * (1 - timerPct)}`,
                    }}
                  />
                </svg>
                <span>{secs}s</span>
              </div>
            )}
          </div>
          <div className="sp-title-wing right" aria-hidden="true" />
        </div>

        {/* 3 Floating Celestial Monolith Shrines */}
        <div className="sp-monolith-row">
          {portals.map((p, idx) => {
            const visual = PORTAL_VISUAL_META[p.id];
            const rarityLabel =
              p.rarity === 'prismatic' ? '棱彩' : p.rarity === 'gold' ? '黄金' : '白银';
            const rarityIcon: GameIconName =
              p.rarity === 'prismatic'
                ? 'prismCrystal'
                : p.rarity === 'gold'
                  ? 'goldStar'
                  : 'silverGem';
            return (
              <button
                key={p.id}
                type="button"
                className={`sp-monolith rarity-${p.rarity}`}
                style={{ '--stagger': `${idx * 75}ms` } as React.CSSProperties}
                onClick={() => onPick(p.id)}
              >
                <span className="sp-monolith-sheen" aria-hidden="true" />
                <span className="sp-keystone-gem" aria-hidden="true" />

                <div className="sp-monolith-top">
                  <span className="sp-region-chip">{p.region}</span>
                  <span className={`sp-tier-chip rarity-${p.rarity}`}>
                    <GameIcon name={rarityIcon} size={12} />
                    <span>{rarityLabel}</span>
                  </span>
                </div>

                {/* Animated Multi-Layer Vector Portal Shrine */}
                <div className="sp-emblem-pedestal">
                  <div className={`sp-pedestal-aura rarity-${p.rarity}`} aria-hidden="true" />
                  <StarlightPortalEmblemSvg portalId={p.id} rarity={p.rarity} size={114} />
                </div>

                <strong className="sp-portal-name">{p.name}</strong>

                {/* Structured Game Loot Chips (Zero Wall-of-Text!) */}
                <div className="sp-reward-chips">
                  {visual ? (
                    visual.chips.map((chip, cIdx) => (
                      <span key={cIdx} className={`sp-loot-chip tone-${chip.tone}`}>
                        <GameIcon name={chip.icon} size={13} />
                        <span>{chip.label}</span>
                      </span>
                    ))
                  ) : (
                    <span className="sp-loot-chip tone-gold">
                      <GameIcon name="sparkles" size={13} />
                      <span>{p.effectSummary}</span>
                    </span>
                  )}
                </div>

                <div className="sp-tagline">{visual?.tagline ?? p.effectSummary}</div>

                <div className="sp-monolith-cta">
                  <kbd>{idx + 1}</kbd>
                  <span>开启传送门</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export function AnvilPickerModal({
  kind,
  options,
  activeOriginTraits = [],
  onPick,
}: {
  kind: 'completed' | 'artifact' | 'radiant' | 'emblem';
  options: ItemId[];
  activeOriginTraits?: string[];
  onPick: (optionIndex: number) => void;
}) {
  const [peekingBoard, setPeekingBoard] = useState(false);

  useEffect(() => {
    setPeekingBoard(false);
  }, [kind, options.length]);

  const anvilIcon: GameIconName =
    kind === 'emblem'
      ? 'tome'
      : kind === 'radiant'
        ? 'sparkles'
        : kind === 'artifact'
          ? 'anvil'
          : 'shield';

  const title =
    kind === 'emblem'
      ? '纹章之书 · 阵营转职四选一'
      : kind === 'radiant'
        ? '光明武器 · 三选一锻造圣坛'
        : kind === 'artifact'
          ? '奥恩神器 · 三选一锻造铁砧'
          : '成装锻造 · 三选一铁砧';

  if (peekingBoard) {
    return (
      <div className="augment-peek-dock">
        <button
          type="button"
          className="augment-reopen-btn tier-gold"
          onClick={() => setPeekingBoard(false)}
        >
          <GameIcon name={anvilIcon} size={15} />
          <span>返回选择 {title}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="sp-ceremony-backdrop anvil-ceremony" role="dialog" aria-label="装备锻造选择铁砧">
      <div className={`sp-anvil-stage anvil-${kind}`}>
        <div className="sp-ceremony-header">
          <div className="sp-title-wing left" aria-hidden="true" />
          <div className="sp-title-core">
            <span className="sp-title-sigil">
              <GameIcon name={anvilIcon} size={20} />
            </span>
            <div className="sp-title-stack">
              <h2>{title}</h2>
            </div>
          </div>
          <div className="sp-title-wing right" aria-hidden="true" />
        </div>

        <div className={`mt-anvil-grid cols-${Math.min(4, Math.max(3, options.length))}`}>
          {options.map((itemId, idx) => {
            const def = ITEM_DEFINITIONS[itemId];
            if (!def) return null;
            const stats: string[] = [];
            if (def.stats.ad) stats.push(`+${def.stats.ad} 攻`);
            if (def.stats.ap) stats.push(`+${def.stats.ap} 法`);
            if (def.stats.asPercent) stats.push(`+${Math.round(def.stats.asPercent * 100)}% 速`);
            if (def.stats.hp) stats.push(`+${def.stats.hp} 血`);
            if (def.stats.hpPercent) stats.push(`+${Math.round(def.stats.hpPercent * 100)}% 血`);
            if (def.stats.armor) stats.push(`+${def.stats.armor} 甲`);
            if (def.stats.mr) stats.push(`+${def.stats.mr} 抗`);
            if (def.stats.startMana) stats.push(`+${def.stats.startMana} 蓝`);
            if (def.stats.critChance) stats.push(`+${Math.round(def.stats.critChance * 100)}% 暴`);
            if (def.stats.critDamage) stats.push(`+${Math.round(def.stats.critDamage * 100)}% 暴伤`);
            if (def.stats.omnivamp) stats.push(`+${Math.round(def.stats.omnivamp * 100)}% 吸`);
            if (def.stats.damageAmp) stats.push(`+${Math.round(def.stats.damageAmp * 100)}% 增伤`);
            if (def.stats.durability) stats.push(`+${Math.round(def.stats.durability * 100)}% 减伤`);
            if (def.stats.attackRange) stats.push(`+${def.stats.attackRange} 射程`);
            const matchesCurrentBoard = Boolean(def.grantsTrait && activeOriginTraits.includes(def.grantsTrait));
            const roleMeta = getItemRecommendedRoleMeta(itemId);
            const shortEffect =
              kind === 'emblem' && def.grantsTrait
                ? `赋予【${def.name.replace('纹章', '')}】羁绊`
                : def.description.replace(/^【[^】]+】\s*/, '').slice(0, 34) +
                  (def.description.replace(/^【[^】]+】\s*/, '').length > 34 ? '…' : '');
            return (
              <button
                key={`${itemId}_${idx}`}
                type="button"
                className={`mt-anvil-option anvil-${kind} ${matchesCurrentBoard ? 'is-synergy-fit' : ''}`}
                onClick={() => onPick(idx)}
              >
                <div className="mt-anvil-top-tags">
                  <span className="mt-anvil-role-tag">
                    <GameIcon name={roleMeta.icon} size={11} />
                    <span>{roleMeta.label}</span>
                  </span>
                  {matchesCurrentBoard && (
                    <span className="mt-anvil-fit-tag">
                      <GameIcon name="check" size={10} />
                      <span>契合</span>
                    </span>
                  )}
                </div>
                <div className="mt-anvil-icon-pedestal">
                  <ItemIconArt itemId={itemId} size={54} />
                </div>
                <strong>{def.name}</strong>
                <div className="mt-anvil-stat-chips">
                  {(stats.length > 0 ? stats.slice(0, 3) : ['全能神装']).map((st, sIdx) => (
                    <span key={sIdx} className="mt-anvil-stat-chip">{st}</span>
                  ))}
                </div>
                <p className="mt-anvil-short-desc">{shortEffect}</p>
                <span className="mt-anvil-cta">选择</span>
              </button>
            );
          })}
        </div>
        <div className="augment-footer-tools" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="augment-peek-btn"
            onClick={() => setPeekingBoard(true)}
          >
            <GameIcon name="eye" size={14} />
            <span>隐藏面板 · 观察棋盘</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function encodeTeamPlanCode(ids: string[]): string {
  const valid = ids.filter((id) => BUYABLE_CHAMPIONS.some((c) => c.id === id)).slice(0, 10);
  return `JBB:${valid.join(',')}`;
}

export function decodeTeamPlanCode(raw: string): string[] {
  const clean = raw.trim().replace(/^JBB:/i, '');
  if (!clean) return [];
  const validSet = new Set(BUYABLE_CHAMPIONS.map((c) => c.id));
  const out: string[] = [];
  for (const token of clean.split(/[,\s;]+/)) {
    const t = token.trim().toLowerCase();
    if (validSet.has(t) && !out.includes(t)) {
      out.push(t);
      if (out.length >= 10) break;
    }
  }
  return out;
}

export function TeamPlannerModal({
  plannedIds,
  ownedConfigIds = [],
  boardConfigIds = [],
  onChangePlanned,
  onClose,
}: {
  plannedIds: string[];
  ownedConfigIds?: string[];
  boardConfigIds?: string[];
  onChangePlanned: (next: string[]) => void;
  onClose: () => void;
}) {
  const [costFilter, setCostFilter] = useState<number>(0);
  const [shareInput, setShareInput] = useState('');
  const [shareMsg, setShareMsg] = useState('');
  const ownedSet = useMemo(() => new Set(ownedConfigIds), [ownedConfigIds]);
  const ownedPlannedCount = useMemo(
    () => plannedIds.filter((id) => ownedSet.has(id)).length,
    [plannedIds, ownedSet],
  );

  const toggleChampion = (id: string) => {
    if (plannedIds.includes(id)) {
      onChangePlanned(plannedIds.filter((x) => x !== id));
    } else if (plannedIds.length < 10) {
      onChangePlanned([...plannedIds, id]);
    }
  };

  const filteredChampions = useMemo(
    () =>
      BUYABLE_CHAMPIONS.filter((c) => (costFilter === 0 ? true : c.cost === costFilter)).sort(
        (a, b) => a.cost - b.cost,
      ),
    [costFilter],
  );

  // Preview trait synergy counts of the currently planned squad
  const plannedSynergies = useMemo(() => {
    const units = plannedIds
      .map((cid) => BUYABLE_CHAMPIONS.find((c) => c.id === cid))
      .filter((c): c is (typeof BUYABLE_CHAMPIONS)[number] => Boolean(c))
      .map((c) => ({ configId: c.id, traits: c.traits }));
    return evaluateSynergies(units).slice(0, 7);
  }, [plannedIds]);

  return (
    <div className="mt-modal-backdrop" onClick={onClose} role="dialog" aria-label="阵容规划器">
      <div className="mt-modal-card mt-planner-card" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <div>
            <div className="mt-kicker">TEAM PLANNER · 阵容推荐与商店高亮</div>
            <h2 className="gv-heading"><GameIcon name="clipboard" size={18} /> 小队规划器（选定英雄将在商店金框高亮提醒）</h2>
          </div>
          <button type="button" className="pc-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Selected Squad Strip */}
        <div className="mt-planned-strip">
          <div className="mt-planned-meta">
            <span>
              已规划阵容 ({plannedIds.length}/10)
              {plannedIds.length > 0 && (
                <em className="mt-owned-prog"> · 已凑齐 {ownedPlannedCount}/{plannedIds.length}</em>
              )}
            </span>
            <div className="mt-planned-traits">
              {plannedSynergies.map((syn) => {
                const isActive = syn.style !== 'inactive';
                const targetBp = syn.nextBreakpoint ?? syn.count;
                return (
                  <span
                    key={syn.traitId}
                    className={`mt-trait-pill tier-${syn.style}`}
                    title={isActive ? `已激活 ${syn.name} (${syn.count}) 羁绊` : `再差 ${Math.max(1, targetBp - syn.count)} 位激活 ${syn.name}`}
                  >
                    <TraitVectorIcon traitId={syn.traitId} size={13} />
                    <span>{syn.name} {syn.count}/{targetBp}</span>
                    {isActive && <GameIcon name="check" size={11} />}
                  </span>
                );
              })}
            </div>
            {plannedIds.length > 0 && (
              <button
                type="button"
                className="mt-clear-btn"
                onClick={() => onChangePlanned([])}
              >
                清空
              </button>
            )}
          </div>
          <div className="mt-planned-slots">
            {Array.from({ length: 10 }, (_, idx) => {
              const cid = plannedIds[idx];
              const cfg = cid ? BUYABLE_CHAMPIONS.find((c) => c.id === cid) : null;
              return cfg ? (
                <button
                  key={`${cid}_${idx}`}
                  type="button"
                  className={`mt-planned-slot filled ${ownedSet.has(cfg.id) ? 'is-owned' : ''}`}
                  style={{ borderColor: ownedSet.has(cfg.id) ? '#4ef2a1' : COST_COLORS[cfg.cost] }}
                  onClick={() => toggleChampion(cfg.id)}
                  title={`${ownedSet.has(cfg.id) ? '✓ 已拥有 · ' : ''}点击移除 ${cfg.name}`}
                >
                  <img src={getChampionArtUrl(cfg.id)} alt={cfg.name} />
                  {ownedSet.has(cfg.id) && <em className="mt-owned-check">✓</em>}
                  <span>{cfg.name}</span>
                </button>
              ) : (
                <div key={idx} className="mt-planned-slot empty">
                  +
                </div>
              );
            })}
          </div>
          {/* Official JinChanChan Share Code Export / Import / Snapshot Board Bar */}
          <div className="mt-share-code-bar">
            {boardConfigIds.length > 0 && (
              <button
                type="button"
                className="mt-apply-btn"
                onClick={() => {
                  const uniqueBoard = Array.from(
                    new Set(boardConfigIds.filter((id) => BUYABLE_CHAMPIONS.some((c) => c.id === id))),
                  ).slice(0, 10);
                  if (uniqueBoard.length > 0) {
                    onChangePlanned(uniqueBoard);
                    setShareMsg(`已一键同步当前棋盘 ${uniqueBoard.length} 位英雄至规划器`);
                    window.setTimeout(() => setShareMsg(''), 2600);
                  }
                }}
              >
                <GameIcon name="refresh" size={12} /> 同步当前棋盘
              </button>
            )}
            <button
              type="button"
              className="mt-apply-btn"
              disabled={plannedIds.length === 0}
              onClick={() => {
                const code = encodeTeamPlanCode(plannedIds);
                void navigator.clipboard?.writeText(code).catch(() => {});
                setShareMsg(`已复制阵容码：${code}`);
                window.setTimeout(() => setShareMsg(''), 2600);
              }}
            >
              <GameIcon name="copy" size={12} /> 复制阵容码
            </button>
            <input
              className="mt-share-input"
              value={shareInput}
              onChange={(e) => setShareInput(e.target.value)}
              placeholder="粘贴好友阵容码 (例: JBB:garen,kayle,lux...)"
            />
            <button
              type="button"
              className="mt-apply-btn"
              onClick={() => {
                const parsed = decodeTeamPlanCode(shareInput);
                if (parsed.length === 0) {
                  setShareMsg('阵容码无效，请检查后重试');
                } else {
                  onChangePlanned(parsed);
                  setShareInput('');
                  setShareMsg(`已导入 ${parsed.length} 位规划英雄`);
                }
                window.setTimeout(() => setShareMsg(''), 2600);
              }}
            >
              <GameIcon name="send" size={12} /> 导入阵容码
            </button>
            {shareMsg && <span className="mt-share-toast">{shareMsg}</span>}
          </div>
        </div>

        {/* 6 Meta Recommended Comps */}
        <div className="mt-section-label"><GameIcon name="flame" size={14} color="#ff9d47" /> 赛季 T0 热门推荐阵容（一键套用）</div>
        <div className="mt-comp-grid">
          {RECOMMENDED_COMPS.map((comp) => (
            <div key={comp.id} className="mt-comp-card">
              <div className="mt-comp-top">
                <span className={`mt-tier-tag tier-${comp.tier.toLowerCase()}`}>{comp.tier}</span>
                <strong>{comp.name}</strong>
                <span className="mt-comp-diff">{comp.difficulty}</span>
              </div>
              <div className="mt-comp-trait">{comp.coreTrait}</div>
              <p>{comp.description}</p>
              <div className="mt-comp-bottom">
                <div className="mt-comp-faces">
                  {comp.championIds.slice(0, 6).map((cid) => (
                    <img key={cid} src={getChampionArtUrl(cid)} alt={cid} />
                  ))}
                </div>
                <button
                  type="button"
                  className="mt-apply-btn"
                  onClick={() => onChangePlanned([...comp.championIds])}
                >
                  一键导入
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Custom 60-Champion Grid */}
        <div className="mt-planner-filter-bar">
          <span className="mt-section-label"><GameIcon name="heroes" size={14} color="#72e8ff" /> 自定义点选英雄</span>
          <div className="mt-cost-filters">
            {[0, 1, 2, 3, 4, 5].map((c) => (
              <button
                key={c}
                type="button"
                className={`mt-cost-btn ${costFilter === c ? 'active' : ''}`}
                onClick={() => setCostFilter(c)}
              >
                {c === 0 ? '全部' : `${c}费`}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-champ-picker-grid">
          {filteredChampions.map((c) => {
            const active = plannedIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                className={`mt-champ-tile ${active ? 'selected' : ''}`}
                style={{ borderColor: active ? '#ffd866' : COST_COLORS[c.cost] }}
                onClick={() => toggleChampion(c.id)}
              >
                <img src={getChampionArtUrl(c.id)} alt={c.name} loading="lazy" />
                <span>{c.name}</span>
                {active && (
                  <em className="mt-pin">
                    <GameIcon name="pin" size={11} color="#ffd866" />
                  </em>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface TftExtendedPrefs {
  autoOpenShopOnPrep: boolean;
  combatReplayAfterFight: boolean;
  hapticEnabled: boolean;
  uiScale: number;
  fpsCap: 30 | 60 | 0;
  performanceMode: boolean;
  powerSaverMode: boolean;
  arenaTheme: ArenaThemeId;
  hideMyName: boolean;
  hideOtherNames: boolean;
  hideIdentity: boolean;
  chatBlacklist: string[];
}

export function GameSettingsModal({
  audioSettings,
  quality,
  initialTab = 'settings',
  tftPrefs,
  onUpdatePrefs,
  onResetDefaults,
  onChangeVolume,
  onToggleBgm,
  onToggleVoice,
  onToggleMute,
  onChangeQuality,
  onClose,
}: {
  audioSettings: AudioSettingsState;
  quality: QualityPreset;
  initialTab?: 'settings' | 'hotkeys';
  tftPrefs?: TftExtendedPrefs;
  onUpdatePrefs?: (patch: Partial<TftExtendedPrefs>) => void;
  onResetDefaults?: () => void;
  onChangeVolume: (v: number) => void;
  onToggleBgm: (v: boolean) => void;
  onToggleVoice: (v: boolean) => void;
  onToggleMute: () => void;
  onChangeQuality: (q: QualityPreset) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'audio' | 'video' | 'gameplay' | 'social' | 'hotkeys'>(
    initialTab === 'hotkeys' ? 'hotkeys' : 'audio',
  );
  const isTouchOrTablet =
    typeof window !== 'undefined' &&
    ((window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
      (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1) ||
      /iPad|iPhone|iPod|Android|Tablet/i.test(navigator.userAgent || ''));
  const [blacklistDraft, setBlacklistDraft] = useState('');

  return (
    <div className="mt-modal-backdrop" onClick={onClose} role="dialog" aria-label="系统设置与操作指引">
      <div className="mt-modal-card mt-settings-card" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <div>
            <div className="mt-kicker">
              {isTouchOrTablet ? 'SETTINGS · 音频 · 图像 · 玩法 · 社交' : 'SETTINGS · 音频 · 图像 · 玩法 · 社交 · 快捷键'}
            </div>
            <h2 className="gv-heading"><GameIcon name="settings" size={18} /> 设置</h2>
          </div>
          <button type="button" className="pc-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="mt-tab-bar">
          <button type="button" className={tab === 'audio' ? 'active' : ''} onClick={() => setTab('audio')}>
            🔊 音频
          </button>
          <button type="button" className={tab === 'video' ? 'active' : ''} onClick={() => setTab('video')}>
            🖥️ 图像
          </button>
          <button type="button" className={tab === 'gameplay' ? 'active' : ''} onClick={() => setTab('gameplay')}>
            🎮 游戏玩法
          </button>
          <button type="button" className={tab === 'social' ? 'active' : ''} onClick={() => setTab('social')}>
            🛡️ 社交
          </button>
          {!isTouchOrTablet && (
            <button type="button" className={tab === 'hotkeys' ? 'active' : ''} onClick={() => setTab('hotkeys')}>
              ⌨️ 快捷键
            </button>
          )}
        </div>

        {tab === 'audio' && (
          <div className="mt-settings-body">
            <div className="mt-setting-row">
              <div>
                <strong className="gv-inline"><GameIcon name="soundOn" size={14} color="#74e8ff" /> 全局音量 ({Math.round(audioSettings.masterVolume * 100)}%)</strong>
                <span>控制技能打击音效、金币爆裂声与背景乐总音量</span>
              </div>
              <div className="mt-slider-wrap">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioSettings.masterVolume * 100)}
                  onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                />
                <button type="button" className="mt-pill-btn" onClick={onToggleMute}>
                  <GameIcon name={audioSettings.muted ? 'soundOff' : 'soundOn'} size={13} />
                  <span>{audioSettings.muted ? '已静音' : '正常'}</span>
                </button>
              </div>
            </div>

            <div className="mt-setting-row">
              <div>
                <strong className="gv-inline"><GameIcon name="sparkles" size={14} color="#ffd866" /> 背景音乐（大厅 / 棋盘交响乐）</strong>
                <span>大厅与战斗双轨无缝渐变背景音乐</span>
              </div>
              <button
                type="button"
                className={`mt-toggle-btn ${audioSettings.bgmEnabled ? 'on' : ''}`}
                onClick={() => onToggleBgm(!audioSettings.bgmEnabled)}
              >
                {audioSettings.bgmEnabled ? '已开启' : '已关闭'}
              </button>
            </div>

            <div className="mt-setting-row">
              <div>
                <strong className="gv-inline"><GameIcon name="megaphone" size={14} color="#ff9d6e" /> 英雄中文合星语音播报</strong>
                <span>英雄合成升至 2★ / 3★ 时触发专属中文语音</span>
              </div>
              <button
                type="button"
                className={`mt-toggle-btn ${audioSettings.voiceEnabled ? 'on' : ''}`}
                onClick={() => onToggleVoice(!audioSettings.voiceEnabled)}
              >
                {audioSettings.voiceEnabled ? '已开启' : '已关闭'}
              </button>
            </div>
          </div>
        )}

        {tab === 'video' && (
          <div className="mt-settings-body">
            <div className="mt-setting-row">
              <div>
                <strong className="gv-inline"><GameIcon name="gem" size={14} color="#a78bfa" /> 特效与渲染画质</strong>
                <span>移动设备或低配电脑可切换「流畅」以获得更高帧率与更低发热</span>
              </div>
              <div className="mt-seg-btns">
                <button type="button" className={quality === 'high' ? 'active' : ''} onClick={() => onChangeQuality('high')}>
                  高画质
                </button>
                <button type="button" className={quality === 'medium' ? 'active' : ''} onClick={() => onChangeQuality('medium')}>
                  流畅
                </button>
              </div>
            </div>

            {tftPrefs && onUpdatePrefs && (
              <>
                <div className="mt-setting-row">
                  <div>
                    <strong>帧数上限</strong>
                    <span>限制最高帧率以平衡流畅度与耗电</span>
                  </div>
                  <div className="mt-seg-btns">
                    {([30, 60, 0] as const).map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        className={tftPrefs.fpsCap === cap ? 'active' : ''}
                        onClick={() => onUpdatePrefs({ fpsCap: cap })}
                      >
                        {cap === 0 ? '无限制' : `${cap} FPS`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-setting-row">
                  <div>
                    <strong>用户界面缩放 ({tftPrefs.uiScale}%)</strong>
                    <span>自由调整局内界面尺寸（80%–120%），适配各种手机与平板</span>
                  </div>
                  <div className="mt-slider-wrap">
                    <input
                      type="range"
                      min={80}
                      max={120}
                      step={5}
                      value={tftPrefs.uiScale}
                      onChange={(e) => onUpdatePrefs({ uiScale: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="mt-setting-row">
                  <div>
                    <strong>3D 棋盘主题氛围</strong>
                    <span>切换本局 3D 棋盘光照与环境主题色调</span>
                  </div>
                  <div className="mt-seg-btns">
                    <button
                      type="button"
                      className={tftPrefs.arenaTheme === 'starlight' ? 'active' : ''}
                      onClick={() => onUpdatePrefs({ arenaTheme: 'starlight' })}
                    >
                      星穹圣殿
                    </button>
                    <button
                      type="button"
                      className={tftPrefs.arenaTheme === 'cyber' ? 'active' : ''}
                      onClick={() => onUpdatePrefs({ arenaTheme: 'cyber' })}
                    >
                      暗紫霓虹
                    </button>
                    <button
                      type="button"
                      className={tftPrefs.arenaTheme === 'emerald' ? 'active' : ''}
                      onClick={() => onUpdatePrefs({ arenaTheme: 'emerald' })}
                    >
                      翡翠森境
                    </button>
                  </div>
                </div>

                <div className="mt-setting-row">
                  <div>
                    <strong>性能模式 / 省电模式</strong>
                    <span>减少次要粒子与高开销特效，大幅延长移动端续航</span>
                  </div>
                  <div className="mt-seg-btns">
                    <button
                      type="button"
                      className={tftPrefs.performanceMode ? 'active' : ''}
                      onClick={() => onUpdatePrefs({ performanceMode: !tftPrefs.performanceMode })}
                    >
                      性能 {tftPrefs.performanceMode ? '开' : '关'}
                    </button>
                    <button
                      type="button"
                      className={tftPrefs.powerSaverMode ? 'active' : ''}
                      onClick={() => onUpdatePrefs({ powerSaverMode: !tftPrefs.powerSaverMode })}
                    >
                      省电 {tftPrefs.powerSaverMode ? '开' : '关'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'gameplay' && tftPrefs && onUpdatePrefs && (
          <div className="mt-settings-body">
            <div className="mt-setting-row">
              <div>
                <strong>在备战环节开始时自动打开商店</strong>
                <span>关闭后，备战期将保持收起商店以获得最大棋盘视野，点击右下角金币圆钮随时展开</span>
              </div>
              <button
                type="button"
                className={`mt-toggle-btn ${tftPrefs.autoOpenShopOnPrep ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ autoOpenShopOnPrep: !tftPrefs.autoOpenShopOnPrep })}
              >
                {tftPrefs.autoOpenShopOnPrep ? '已开启' : '已关闭'}
              </button>
            </div>

            <div className="mt-setting-row">
              <div>
                <strong>触觉反馈（移动端震动）</strong>
                <span>购买经验、升星合成与操作按钮时提供细腻震动反馈</span>
              </div>
              <button
                type="button"
                className={`mt-toggle-btn ${tftPrefs.hapticEnabled ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ hapticEnabled: !tftPrefs.hapticEnabled })}
              >
                {tftPrefs.hapticEnabled ? '已开启' : '已关闭'}
              </button>
            </div>

            <div className="mt-setting-row">
              <div>
                <strong>在战斗环节过后保留战报摘要</strong>
                <span>便于每回合结束后快速复盘伤害与承伤数据</span>
              </div>
              <button
                type="button"
                className={`mt-toggle-btn ${tftPrefs.combatReplayAfterFight ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ combatReplayAfterFight: !tftPrefs.combatReplayAfterFight })}
              >
                {tftPrefs.combatReplayAfterFight ? '已开启' : '已关闭'}
              </button>
            </div>
          </div>
        )}

        {tab === 'social' && tftPrefs && onUpdatePrefs && (
          <div className="mt-settings-body">
            <div className="mt-setting-row">
              <div>
                <strong>隐藏我的名称</strong>
                <span>局内名牌隐藏本人昵称（主播/防窥模式）</span>
              </div>
              <button
                type="button"
                className={`mt-toggle-btn ${tftPrefs.hideMyName ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ hideMyName: !tftPrefs.hideMyName })}
              >
                {tftPrefs.hideMyName ? '已隐藏' : '显示'}
              </button>
            </div>

            <div className="mt-setting-row">
              <div>
                <strong>隐藏其他玩家名称</strong>
                <span>局内将其他玩家昵称以匿名代号显示</span>
              </div>
              <button
                type="button"
                className={`mt-toggle-btn ${tftPrefs.hideOtherNames ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ hideOtherNames: !tftPrefs.hideOtherNames })}
              >
                {tftPrefs.hideOtherNames ? '已隐藏' : '显示'}
              </button>
            </div>

            <div className="mt-setting-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
              <div>
                <strong>聊天黑名单 ({tftPrefs.chatBlacklist.length})</strong>
                <span>拉黑后将自动屏蔽该玩家的公屏与房间聊天消息</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="mt-share-input"
                  style={{ flex: 1 }}
                  placeholder="输入玩家昵称…"
                  value={blacklistDraft}
                  onChange={(e) => setBlacklistDraft(e.target.value)}
                />
                <button
                  type="button"
                  className="mt-apply-btn"
                  disabled={!blacklistDraft.trim()}
                  onClick={() => {
                    const name = blacklistDraft.trim();
                    if (!name) return;
                    if (!tftPrefs.chatBlacklist.includes(name)) {
                      onUpdatePrefs({ chatBlacklist: [...tftPrefs.chatBlacklist, name] });
                    }
                    setBlacklistDraft('');
                  }}
                >
                  拉入黑名单
                </button>
              </div>
              {tftPrefs.chatBlacklist.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {tftPrefs.chatBlacklist.map((name) => (
                    <button
                      key={name}
                      type="button"
                      className="mt-clear-btn"
                      onClick={() =>
                        onUpdatePrefs({ chatBlacklist: tftPrefs.chatBlacklist.filter((n) => n !== name) })
                      }
                    >
                      {name} ✕
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'hotkeys' && (
          <div className="mt-hotkeys-body">
            <div className="mt-hotkey-grid">
              {[
                ['D', '刷新英雄商店（消耗 2 金币或优先消耗免费刷新，含防重保护）'],
                ['F / Shift+F', '购买 4 点经验；按住 Shift+F 一键连买直接升满下一级！'],
                ['W', '快捷上阵备战席英雄 / 将棋盘英雄撤回备战席'],
                ['E', '快速出售当前鼠标悬停或选中的英雄'],
                ['M', '备战期一键左右水平镜像全队站位（反制刺客/机器人）'],
                ['A', '备战期一键智能布阵（前排承伤、后排安全输出）'],
                ['B', '按星级与费用从左到右整齐排列备战席棋子'],
                ['L', '快速锁定 / 解锁当前英雄商店'],
                ['S', '展开 / 收起底部商店面板，释放 3D 观战视野'],
                ['Alt+1~5', '无须挪动鼠标，极速直购商店第 1~5 号位英雄！'],
                ['H / ?', '一键呼出 / 关闭本快捷键手册'],
                ['Q / R / Tab', '极速循环切屏侦察其他 7 名玩家的真实 3D 战场与海克斯'],
                ['G', '打开 / 关闭小小英雄 3D 快捷气泡表情轮盘'],
                ['T', '打开 / 关闭【小队阵容规划器】（支持 JBB 阵容码导入导出）'],
                ['Space', '立即回到自己的 3D 棋盘并重置标准黄金视角'],
                ['Esc', '取消当前选中的消耗品（拆卸/重铸/复制器）或关闭弹窗'],
                ['右键商店卡', '无需购卡占位，直接预览该英雄 1★~3★ 属性与大招详情'],
                ['右键地面', '控制 3D 小小英雄自由移动并自动拾取战利品法球'],
                ['拖拽装备', '拖到散件或英雄身上实时预览合成大件与冲突预警'],
              ].map(([k, desc]) => (
                <div key={k} className="mt-hotkey-row">
                  <kbd>{k}</kbd>
                  <span>{desc}</span>
                </div>
              ))}
            </div>
            <div className="mt-mobile-tip">
              📱 <strong>移动端横屏操作提示</strong>：点击英雄后可在右侧属性面板直接点击
              【上阵/撤回】【出售】或【拆卸装备】大按钮，无需复杂鼠标右键即可畅玩！
            </div>
          </div>
        )}

        {/* Official TFT Mobile Fixed Bottom Bar: Reset Defaults (exit/surrender moved to top-right 菜单) */}
        <div className="mt-settings-footer">
          <span />
          {onResetDefaults && (
            <button type="button" className="mt-reset-footer-btn" onClick={onResetDefaults}>
              恢复默认设置
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


export function filterCompendiumChampions(
  costFilter: number,
  traitFilter: string,
  query: string,
) {
  const q = query.trim().toLowerCase();
  return BUYABLE_CHAMPIONS.filter((c) => {
    if (costFilter > 0 && c.cost !== costFilter) return false;
    if (traitFilter !== 'all' && !c.traits.includes(traitFilter as TraitId)) return false;
    if (q) {
      const hay = `${c.name} ${c.title} ${c.id} ${c.skill?.name ?? ''} ${c.skill?.description ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh'));
}

export function ChampionCompendiumModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [costFilter, setCostFilter] = useState(0);
  const [traitFilter, setTraitFilter] = useState('all');
  const [query, setQuery] = useState('');

  const list = useMemo(
    () => filterCompendiumChampions(costFilter, traitFilter, query),
    [costFilter, traitFilter, query],
  );

  if (!open) return null;

  const allTraits = Object.values(TRAIT_DEFINITIONS);

  return (
    <div className="mt-modal-backdrop" onClick={onClose} role="dialog" aria-label="60位全英雄图鉴">
      <div className="mt-modal-card mt-compendium-card" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <div>
            <div className="mt-kicker">CHAMPION COMPENDIUM · 60 位全英雄图鉴与技能百科</div>
            <h2 className="gv-heading"><GameIcon name="heroes" size={18} /> 星穹英雄图鉴 ({list.length}/60)</h2>
          </div>
          <button type="button" className="pc-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="compendium-filters">
          <input
            type="text"
            className="armory-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索英雄名称或技能关键词（例：眩晕、护盾、真伤、处决、疾风·凌羽…）"
          />
          <div className="mt-cost-filters">
            {[0, 1, 2, 3, 4, 5].map((c) => {
              const cnt = c === 0 ? BUYABLE_CHAMPIONS.length : BUYABLE_CHAMPIONS.filter((ch) => ch.cost === c).length;
              return (
                <button
                  key={c}
                  type="button"
                  className={`mt-cost-btn ${costFilter === c ? 'active' : ''}`}
                  onClick={() => setCostFilter(c)}
                >
                  {c === 0 ? `全部(${cnt})` : `${c}费(${cnt})`}
                </button>
              );
            })}
          </div>
          <select
            className="compendium-trait-select"
            value={traitFilter}
            onChange={(e) => setTraitFilter(e.target.value)}
            aria-label="按羁绊筛选英雄"
          >
            <option value="all">全部羁绊 (12阵营 + 11职业)</option>
            {allTraits.map((t) => (
              <option key={t.id} value={t.id}>
                {t.icon} {t.name} ({t.category === 'origin' ? '阵营' : '职业'})
              </option>
            ))}
          </select>
          {(costFilter !== 0 || traitFilter !== 'all' || query.trim() !== '') && (
            <button
              type="button"
              className="mt-clear-btn"
              onClick={() => {
                setCostFilter(0);
                setTraitFilter('all');
                setQuery('');
              }}
              title="一键重置所有筛选条件"
            >
              ↺ 重置
            </button>
          )}
        </div>

        <div className="compendium-grid">
          {list.map((c) => {
            const hp1 = Math.round(c.stats.maxHp);
            const hp3 = Math.round(c.stats.maxHp * (c.cost === 5 ? 5.2 : 3.24));
            const ad1 = Math.round(c.stats.attackDamage);
            const ad3 = Math.round(c.stats.attackDamage * (c.cost === 5 ? 3.6 : 2.25));
            return (
              <div key={c.id} className={`compendium-hero-card cost-${c.cost}`}>
                <div className="chc-top">
                  <img className="chc-art" src={getChampionArtUrl(c.id)} alt={c.name} loading="lazy" />
                  <div className="chc-meta">
                    <div className="chc-name-row">
                      <strong>{c.name}</strong>
                      <span className={`spp-cost-tag cost-${c.cost}`}><GameIcon name="gold" size={11} /> {c.cost}费</span>
                    </div>
                    <div className="chc-traits">
                      {c.traits.map((t) => (
                        <span key={t} className="gv-inline">
                          <TraitVectorIcon traitId={t} size={12} />
                          {TRAIT_DEFINITIONS[t]?.name}
                        </span>
                      ))}
                    </div>
                    <div className="chc-nums">
                      <span className="gv-inline"><GameIcon name="heart" size={11} color="#ff6b8b" />{hp1}~{hp3}</span>
                      <span className="gv-inline"><GameIcon name="sword" size={11} color="#ffb957" />{ad1}~{ad3}</span>
                      <span className="gv-inline"><GameIcon name="mana" size={11} color="#64d2ff" />{c.stats.startMana}/{c.stats.maxMana}</span>
                      <span className="gv-inline"><GameIcon name="range" size={11} color="#7ef5b8" />{c.stats.attackRange}格</span>
                    </div>
                  </div>
                </div>
                {c.skill && (
                  <div className="chc-skill">
                    <b>✦ {c.skill.name}</b>：{c.skill.description}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
