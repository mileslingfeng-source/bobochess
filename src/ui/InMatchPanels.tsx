import React, { useEffect, useRef, useState } from 'react';
import { ChampionCardArt } from './ChampionCardArt';
import { ItemIconArt } from './ItemIconArt';
import { TraitVectorIcon } from './GameVectorIcons';
import { ITEM_DEFINITIONS, getUnitEffectiveTraits, type ItemId } from '../shared/data/items';
import { TRAIT_DEFINITIONS } from '../shared/data/synergies';
import { computeLiveSkillNumbers } from '../shared/core/statCalculator';
import type { UnitConfig, UnitHudSnapshot } from '../game/types';
import {
  onlineClient,
  type ChatMessageDto,
  type DirectMessageDto,
  type FriendEntryDto,
} from '../services/onlineClient';

const RECOMMENDED_ITEMS_BY_ROLE: Record<string, ItemId[]> = {
  tank: ['warmogs_armor', 'bramble_vest', 'dragons_claw'],
  warrior: ['bloodthirster', 'titans_resolve', 'steraks_gage'],
  assassin: ['infinity_edge', 'hand_of_justice', 'edge_of_night'],
  marksman: ['guinsoos_rageblade', 'infinity_edge', 'last_whisper'],
  mage: ['spear_of_shojin', 'jeweled_gauntlet', 'rabadons_deathcap'],
  support: ['blue_buff', 'archangels_staff', 'morellonomicon'],
};

/**
 * Official TFT Mobile Center-Board Spartan / Vanguard Crest SVG
 * Replaces any crude emoji with a sleek translucent geometric helmet silhouette.
 */
export const TftPopulationCrestSvg: React.FC<{ under: boolean }> = ({ under }) => (
  <svg
    className={`tcpp-crest-svg ${under ? 'is-under' : 'is-full'}`}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="tcppHelmGrad" x1="32" y1="6" x2="32" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={under ? '#e0f7ff' : '#cbd5e1'} />
        <stop offset="50%" stopColor={under ? '#38bdf8' : '#94a3b8'} />
        <stop offset="100%" stopColor={under ? '#0284c7' : '#475569'} />
      </linearGradient>
    </defs>
    {/* Spartan Crest Plume & Helmet Dome */}
    <path
      d="M32 6C17.5 6 10 16.2 10 30.5V43.5L19.5 55H25.5V42L21 37V28.5L28 31.5V52L32 56L36 52V31.5L43 28.5V37L38.5 42V55H44.5L54 43.5V30.5C54 16.2 46.5 6 32 6Z"
      fill="url(#tcppHelmGrad)"
      fillOpacity={under ? '0.88' : '0.45'}
      stroke={under ? '#bae6fd' : 'rgba(226,232,240,0.45)'}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Central T-Visor Cutout Highlight */}
    <path
      d="M27.5 14H36.5L34.5 27H29.5L27.5 14Z"
      fill={under ? '#f0f9ff' : '#e2e8f0'}
      fillOpacity={under ? '0.55' : '0.25'}
    />
  </svg>
);

const ROLE_LABELS: Record<string, { label: string; pos: string }> = {
  tank: { label: '物理坦克', pos: '前排' },
  warrior: { label: '物理战士', pos: '前排' },
  assassin: { label: '物理刺客', pos: '前排' },
  marksman: { label: '物理射手', pos: '后排' },
  mage: { label: '魔法施法者', pos: '后排' },
  support: { label: '增益辅助', pos: '后排' },
};

function calcUnitSellGold(cost: number, star: 1 | 2 | 3): number {
  if (cost <= 0) return 0;
  if (star === 1) return cost;
  if (star === 2) return cost === 1 ? 3 : cost * 3 - 1;
  return cost === 1 ? 9 : cost * 9 - 1;
}

/** 10 Official TFT Champion Stat Icons (2 rows x 5 columns) */
const TftStatIcon: React.FC<{ kind: string }> = ({ kind }) => {
  switch (kind) {
    case 'ad': // Orange Fist
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M5 10V6.5a1.5 1.5 0 013 0V9m0-3.5a1.5 1.5 0 013 0V9m0-2.5a1.5 1.5 0 013 0V10m0-1.5a1.5 1.5 0 013 0V12c0 3-2.2 5-5.5 5H9.5C6.8 17 5 15 5 12.5V10z" fill="#fb923c" />
        </svg>
      );
    case 'adPct': // Orange Axe (Bonus AD%)
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M4 16L13 7M10 4c3 0 6 2.5 6 5.5-2.5 0-4.5-1-6-2.5V4z" stroke="#f97316" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="#fb923c" />
        </svg>
      );
    case 'ap': // Purple Staff/Wand
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M4 16l8-8" stroke="#a78bfa" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12.5 3.5l4 4-3 3-4-4 3-3z" fill="#8b5cf6" />
        </svg>
      );
    case 'armor': // Gold Shield
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M10 2.5L4 5v4.8c0 3.7 2.6 6.8 6 7.7 3.4-.9 6-4 6-7.7V5l-6-2.5z" fill="#f59e0b" fillOpacity="0.25" stroke="#fbbf24" strokeWidth="1.8" />
        </svg>
      );
    case 'mr': // Cyan Concentric Magic Resist Circle
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <circle cx="10" cy="10" r="6.5" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="10" cy="10" r="2.8" fill="#7dd3fc" />
        </svg>
      );
    case 'as': // Yellow Crossed Sword
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M5 15l9-9m-2-1h3v3M5 6l2 2m6 6l2 2" stroke="#fde047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'crit': // Red Starburst
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M10 2.5l2.2 5 5.3.5-4 3.5 1.3 5.2L10 13.8l-4.8 2.9 1.3-5.2-4-3.5 5.3-.5L10 2.5z" fill="#ef4444" />
        </svg>
      );
    case 'vamp': // Crimson Omnivamp Fangs
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M4 6h12v3l-2.5 5L11 9.5H9L6.5 14 4 9V6z" fill="#e11d48" />
        </svg>
      );
    case 'amp': // Upward Damage Amp Burst
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <path d="M10 3l5.5 11-3.5-1.5L10 16l-2-3.5L4.5 14 10 3z" fill="#f8fafc" stroke="#f87171" strokeWidth="1.1" />
        </svg>
      );
    default: // Green Durability Shield Square
      return (
        <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
          <rect x="4" y="4" width="12" height="12" rx="2.5" fill="#10b981" fillOpacity="0.22" stroke="#34d399" strokeWidth="2" />
        </svg>
      );
  }
};

export interface TftHeroInspectorCardProps {
  unit: UnitHudSnapshot;
  config: UnitConfig;
  itemInventory: ItemId[];
  canSell: boolean;
  onClose: () => void;
  onSell: (uid: string) => void;
  onInspectItem: (itemId: ItemId | null) => void;
}

export const TftHeroInspectorCard: React.FC<TftHeroInspectorCardProps> = ({
  unit,
  config,
  itemInventory,
  canSell,
  onClose,
  onSell,
  onInspectItem,
}) => {
  const [skillExpanded, setSkillExpanded] = useState(false);
  const [roleExpanded, setRoleExpanded] = useState(false);
  const [activeStatTip, setActiveStatTip] = useState<string | null>(null);

  // Reset expandable sub-panels when switching to another unit
  useEffect(() => {
    setSkillExpanded(false);
    setRoleExpanded(false);
    setActiveStatTip(null);
  }, [unit.uid]);

  const effTraits = getUnitEffectiveTraits(config.traits, [
    ...unit.items,
    ...(unit.temporaryItems ?? []),
  ]);
  const roleMeta = ROLE_LABELS[config.role] ?? ROLE_LABELS.warrior;
  const bisItems = RECOMMENDED_ITEMS_BY_ROLE[config.role] ?? RECOMMENDED_ITEMS_BY_ROLE.warrior;
  const sellGold = calcUnitSellGold(config.cost, unit.star);
  const baseAd = Math.max(1, config.stats.attackDamage);
  const bonusAdPct = Math.max(0, Math.round(((unit.ad - baseAd) / baseAd) * 100));
  const liveSk = config.skill
    ? computeLiveSkillNumbers(config, unit.star, unit.ad, unit.ap, unit.damageAmp)
    : null;

  const stats10 = [
    { key: 'ad', label: '攻击力', val: `${Math.round(unit.ad)}`, tip: `物理攻击力：${Math.round(unit.ad)}` },
    { key: 'adPct', label: '物理加成', val: `${bonusAdPct}%`, tip: `额外攻击力加成：+${bonusAdPct}%` },
    { key: 'ap', label: '法术强度', val: `${Math.max(0, Math.round(unit.ap - 100))}%`, tip: `法术强度：${Math.round(unit.ap)}%` },
    { key: 'armor', label: '护甲', val: `${Math.round(unit.armor)}`, tip: `护甲 ${Math.round(unit.armor)}（物理减伤 ${Math.round((unit.armor / (100 + unit.armor)) * 100)}%）` },
    { key: 'mr', label: '魔抗', val: `${Math.round(unit.mr)}`, tip: `魔抗 ${Math.round(unit.mr)}（魔法减伤 ${Math.round((unit.mr / (100 + unit.mr)) * 100)}%）` },
    { key: 'as', label: '攻速', val: `${(unit.effectiveAs ?? unit.as).toFixed(2)}`, tip: `攻击速度：${(unit.effectiveAs ?? unit.as).toFixed(2)} 次/秒` },
    { key: 'crit', label: '暴击率', val: `${Math.round(unit.critChance * 100)}%`, tip: `暴击率 ${Math.round(unit.critChance * 100)}% / 暴伤 ${Math.round(unit.critMult * 100)}%` },
    { key: 'vamp', label: '全能吸血', val: `${Math.round(unit.omnivamp * 100)}%`, tip: `全能吸血：${Math.round(unit.omnivamp * 100)}%` },
    { key: 'amp', label: '伤害增幅', val: `${Math.round(unit.damageAmp * 100)}%`, tip: `伤害增幅：+${Math.round(unit.damageAmp * 100)}%` },
    { key: 'dur', label: '伤害减免', val: `${Math.round(unit.durability * 100)}%`, tip: `伤害减免：${Math.round(unit.durability * 100)}%` },
  ];

  const equippedAll: Array<{ id: ItemId; temp?: boolean }> = [
    ...unit.items.map((id) => ({ id })),
    ...(unit.temporaryItems ?? []).map((id) => ({ id, temp: true })),
  ];

  return (
    <div className="tft-mob-inspector" onClick={(e) => e.stopPropagation()}>
      {/* Top Star Crown Notch */}
      <div className={`tmi-star-notch star-${unit.star}`}>
        <span>{'★'.repeat(unit.star)}</span>
      </div>
      <button type="button" className="tmi-close-x" onClick={onClose} aria-label="关闭英雄详情">
        ×
      </button>

      {/* Header: Portrait + Name + Cost | Range + Position */}
      <div className="tmi-head">
        <div className={`tmi-portrait cost-${Math.max(1, Math.min(5, config.cost))}`}>
          <ChampionCardArt
            configId={config.id}
            role={config.role}
            traits={config.traits}
            cost={Math.max(1, Math.min(5, config.cost)) as 1 | 2 | 3 | 4 | 5}
          />
        </div>
        <div className="tmi-identity">
          <div className="tmi-name">{config.name}</div>
          <div className="tmi-cost">
            <span className="tmi-coin">🪙</span>
            <strong>{config.cost > 0 ? config.cost : '首领'}</strong>
          </div>
        </div>
        <div className="tmi-range-pos">
          <span title="攻击距离">🏹 {unit.attackRange}格</span>
          <span title="推荐站位">⬡ {unit.attackRange <= 2 ? '前排' : roleMeta.pos}</span>
        </div>
      </div>

      {/* Compact Traits Row */}
      {effTraits.length > 0 && (
        <div className="tmi-traits">
          {effTraits.map((tid) => (
            <span key={tid} className="tmi-trait-item">
              <TraitVectorIcon traitId={tid} size={13} />
              <span>{TRAIT_DEFINITIONS[tid]?.name}</span>
            </span>
          ))}
        </div>
      )}

      {/* HP & Mana Bars */}
      <div className="tmi-bars">
        <div className="tmi-hp-bar">
          <div
            className="tmi-hp-fill"
            style={{ width: `${Math.max(0, Math.min(100, (unit.hp / Math.max(1, unit.maxHp)) * 100))}%` }}
          />
          <span>
            {Math.round(unit.hp)}/{Math.round(unit.maxHp)}
          </span>
        </div>
        <div className="tmi-mp-bar">
          <div
            className="tmi-mp-fill"
            style={{ width: `${Math.max(0, Math.min(100, (unit.mana / Math.max(1, unit.maxMana)) * 100))}%` }}
          />
          <span>
            {Math.round(unit.mana)}/{Math.round(unit.maxMana)}
          </span>
        </div>
      </div>

      {/* 10 Official TFT Stat Icons (2 rows x 5 cols) */}
      <div className="tmi-stats-10">
        {stats10.map((st) => (
          <button
            key={st.key}
            type="button"
            className={`tmi-stat-cell ${activeStatTip === st.tip ? 'active' : ''}`}
            title={st.tip}
            onClick={() => setActiveStatTip((prev) => (prev === st.tip ? null : st.tip))}
          >
            <TftStatIcon kind={st.key} />
            <span>{st.val}</span>
          </button>
        ))}
      </div>
      {activeStatTip && <div className="tmi-stat-tip">{activeStatTip}</div>}

      {/* Compact Click-to-Expand Skill Row */}
      {config.skill && (
        <div className="tmi-skill-wrap">
          <button
            type="button"
            className={`tmi-skill-btn ${skillExpanded ? 'open' : ''}`}
            onClick={() => setSkillExpanded((v) => !v)}
          >
            <span className="tmi-skill-ico">✦</span>
            <strong className="tmi-skill-name">{config.skill.name}</strong>
            <span className="tmi-chevron">{skillExpanded ? '▲' : '▼'}</span>
          </button>
          {skillExpanded && liveSk && (
            <div className="tmi-skill-detail">
              <div className="tmi-sk-nums">
                {liveSk.estimatedDamage > 0 && (
                  <span>
                    伤害 <b>{liveSk.estimatedDamage}</b>
                    {liveSk.adScalePct > 0 ? ` (${liveSk.adScalePct}%AD)` : ''}
                    {liveSk.apScalePct > 0 ? ` (${liveSk.apScalePct}%AP)` : ''}
                  </span>
                )}
                {liveSk.estimatedShield > 0 && <span>护盾 <b>{liveSk.estimatedShield}</b></span>}
                {liveSk.estimatedHeal > 0 && <span>治疗 <b>{liveSk.estimatedHeal}</b></span>}
              </div>
              <p>{config.skill.description}</p>
            </div>
          )}
        </div>
      )}

      {/* Click-to-Expand Role & Recommended Build Button */}
      <div className="tmi-role-wrap">
        <button
          type="button"
          className={`tmi-role-btn ${roleExpanded ? 'open' : ''}`}
          onClick={() => setRoleExpanded((v) => !v)}
        >
          <span>⚔ {roleMeta.label}</span>
          <span className="tmi-chevron">{roleExpanded ? '▲' : '推荐出装 ▾'}</span>
        </button>
        {roleExpanded && (
          <div className="tmi-bis-drawer">
            {bisItems.slice(0, 3).map((itemId) => {
              const def = ITEM_DEFINITIONS[itemId];
              const hasPart = Boolean(def?.recipe?.some((c) => itemInventory.includes(c)));
              return (
                <button
                  key={itemId}
                  type="button"
                  className={`tmi-bis-item ${hasPart ? 'has-part' : ''}`}
                  onClick={() => onInspectItem(itemId)}
                  title={def?.name}
                >
                  <ItemIconArt itemId={itemId} size={22} />
                  <span>{def?.shortName}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3 Recessed Equipment Slots (Empty = Silhouette, Filled = Item Icon) */}
      <div className="tmi-equip-3">
        {[0, 1, 2].map((slotIdx) => {
          const eq = equippedAll[slotIdx];
          return (
            <button
              key={slotIdx}
              type="button"
              className={`tmi-equip-slot ${eq ? 'filled' : 'empty'}`}
              disabled={!eq}
              onClick={() => eq && onInspectItem(eq.id)}
              title={eq ? ITEM_DEFINITIONS[eq.id]?.name : '空装备槽'}
            >
              {eq ? (
                <ItemIconArt itemId={eq.id} size={30} />
              ) : (
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
                  <path
                    d="M8 4l4 2 4-2 4 3-2 4-1-1v10H7V10l-1 1-2-4 4-3z"
                    fill="rgba(148,163,184,0.22)"
                  />
                </svg>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Sell Button (Own Units Only) */}
      {canSell && sellGold > 0 && (
        <button
          type="button"
          className="tmi-sell-btn"
          onClick={() => {
            onSell(unit.uid);
            onClose();
          }}
        >
          <span>🗑</span>
          <span>🪙 +{sellGold}</span>
        </button>
      )}
    </div>
  );
};

/* ============================================================================
 * IN-MATCH CHATROOM DRAWER (ALL 8-PLAYER MATCH CHAT + FRIENDS DM CHAT)
 * ============================================================================ */
const QUICK_CHAT_PHRASES = [
  '有人顶不住了，朋友们战力拉满帮他速八~',
  '就这，就这？',
  '一胜一负，经济稳固...',
  '朋友，你是在刮痧吗？',
  '朋友们提战力了，断第一名连胜！',
  '还有谁？！我要打七个！',
  '这把稳了，大家随意~',
];

export interface InMatchChatDrawerProps {
  open: boolean;
  matchChannelId: string;
  myAccountId: string;
  myDisplayName: string;
  onClose: () => void;
}

export const InMatchChatDrawer: React.FC<InMatchChatDrawerProps> = ({
  open,
  matchChannelId,
  myAccountId,
  myDisplayName,
  onClose,
}) => {
  const [tab, setTab] = useState<'all' | 'friends'>('all');
  const [allMessages, setAllMessages] = useState<ChatMessageDto[]>([]);
  const [friends, setFriends] = useState<FriendEntryDto[]>([]);
  const [selectedFriendId, setSelectedFriendId] = useState<string>('');
  const [dmMessages, setDmMessages] = useState<DirectMessageDto[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void onlineClient
      .fetchSocialState()
      .then((st) => {
        if (!alive) return;
        const list = st.friends ?? [];
        setFriends(list);
        if (!selectedFriendId && list.length > 0) {
          setSelectedFriendId(list[0].id);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, selectedFriendId]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const load = async () => {
      try {
        if (tab === 'all') {
          const list = await onlineClient.fetchChatMessages(matchChannelId);
          if (alive) setAllMessages(list.slice(-40));
        } else if (selectedFriendId) {
          const list = await onlineClient.fetchDirectMessages(selectedFriendId);
          if (alive) setDmMessages(list.slice(-40));
        }
      } catch {
        // Non-blocking chat poll
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [open, tab, matchChannelId, selectedFriendId]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [allMessages.length, dmMessages.length, tab]);

  if (!open) return null;

  const handleSend = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      if (tab === 'all') {
        const msg = await onlineClient.sendChatMessage(clean, matchChannelId);
        setAllMessages((prev) => [...prev.slice(-39), msg]);
      } else if (selectedFriendId) {
        const dm = await onlineClient.sendDirectMessage(selectedFriendId, clean);
        setDmMessages((prev) => [...prev.slice(-39), dm]);
      }
      setDraft('');
    } catch {
      // Optimistic local echo for offline/solo matches
      if (tab === 'all') {
        setAllMessages((prev) => [
          ...prev.slice(-39),
          {
            id: `local_${Date.now()}`,
            channel: matchChannelId,
            accountId: myAccountId,
            senderName: myDisplayName,
            senderRank: '黄金',
            avatarColor: '#facc15',
            text: clean,
            sentAt: new Date().toISOString(),
          },
        ]);
        setDraft('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="imc-drawer" onClick={(e) => e.stopPropagation()}>
      {/* Left Vertical Tabs: 全部 | 好友 */}
      <div className="imc-tabs">
        <button
          type="button"
          className={tab === 'all' ? 'active' : ''}
          onClick={() => setTab('all')}
        >
          <span>👥</span>
          <span>全部</span>
        </button>
        <button
          type="button"
          className={tab === 'friends' ? 'active' : ''}
          onClick={() => setTab('friends')}
        >
          <span>👤</span>
          <span>好友</span>
        </button>
      </div>

      {/* Middle Message Area */}
      <div className="imc-main">
        <div className="imc-head">
          <strong>{tab === 'all' ? '[全部] 战局聊天室' : '[好友] 私聊消息'}</strong>
          <button type="button" className="imc-close" onClick={onClose} aria-label="关闭聊天室">
            ×
          </button>
        </div>

        {tab === 'friends' && (
          <div className="imc-friend-strip">
            {friends.length === 0 ? (
              <span className="imc-empty-hint">暂无在线好友</span>
            ) : (
              friends.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`imc-friend-chip ${selectedFriendId === f.id ? 'active' : ''}`}
                  onClick={() => setSelectedFriendId(f.id)}
                >
                  <i className={`imc-dot ${f.online ? 'on' : ''}`} />
                  {f.displayName}
                </button>
              ))
            )}
          </div>
        )}

        <div className="imc-feed" ref={feedRef}>
          {tab === 'all' ? (
            allMessages.length === 0 ? (
              <div className="imc-empty">暂无聊天信息</div>
            ) : (
              allMessages.map((m) => (
                <div key={m.id} className={`imc-msg ${m.accountId === myAccountId ? 'is-me' : ''}`}>
                  <strong className="imc-sender">{m.senderName}：</strong>
                  <span>{m.text}</span>
                </div>
              ))
            )
          ) : dmMessages.length === 0 ? (
            <div className="imc-empty">
              {friends.length === 0 ? '先在大厅添加好友即可战局内随时私聊' : '暂无与该好友的聊天记录'}
            </div>
          ) : (
            dmMessages.map((m) => {
              const friendName = friends.find((f) => f.id === m.fromId)?.displayName || '好友';
              return (
                <div key={m.id} className={`imc-msg ${m.fromId === myAccountId ? 'is-me' : ''}`}>
                  <strong className="imc-sender">{m.fromId === myAccountId ? myDisplayName : friendName}：</strong>
                  <span>{m.text}</span>
                </div>
              );
            })
          )}
        </div>

        <form
          className="imc-input-row"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend(draft);
          }}
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={tab === 'all' ? '向本局全部 8 名玩家发言…' : '给好友发送私聊消息…'}
            maxLength={120}
            disabled={tab === 'friends' && !selectedFriendId}
          />
          <button type="submit" disabled={!draft.trim() || sending || (tab === 'friends' && !selectedFriendId)}>
            发送
          </button>
        </form>
      </div>

      {/* Right Column: 快捷用语 */}
      <div className="imc-quick-col">
        <div className="imc-quick-head">快捷用语</div>
        <div className="imc-quick-list">
          {QUICK_CHAT_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              className="imc-quick-item"
              onClick={() => void handleSend(phrase)}
            >
              {phrase}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * RICH TFT EMOTE, INTERACTION PROP & LITTLE LEGEND ACTION DRAWER (图5)
 * ============================================================================ */
export interface RichEmoteDrawerProps {
  open: boolean;
  onTriggerEmote: (icon: string, text: string) => void;
  onClose: () => void;
}

const INTERACT_PROPS = [
  ['🍗', '请你吃鸡腿！'],
  ['💖', '爱心暴击！'],
  ['🔫', '星穹水枪滋你！'],
  ['🎁', '送你惊喜礼盒！'],
  ['🔮', '欧气法球加持！'],
  ['🧧', '大吉大利发红包！'],
];

const LEGEND_ACTIONS = [
  ['🕺', '舞蹈 I'],
  ['🙌', '欢呼 II'],
  ['😜', '嘲讽 III'],
];

const STICKER_EMOTES = [
  ['❓', '什么情况？'],
  ['🏆', '吃鸡稳了！'],
  ['👑', '三星五费！'],
  ['😂', '哈哈大笑！'],
  ['🙏', '手下留情！'],
  ['👍', '精彩操作！'],
];

export const RichEmoteDrawer: React.FC<RichEmoteDrawerProps> = ({ open, onTriggerEmote, onClose }) => {
  if (!open) return null;
  return (
    <div className="rich-emote-drawer" onClick={(e) => e.stopPropagation()}>
      <div className="red-section">
        <div className="red-sec-ico" title="互动道具">🪄</div>
        <div className="red-grid">
          {INTERACT_PROPS.map(([ico, txt]) => (
            <button
              key={txt}
              type="button"
              className="red-item-btn prop"
              title={txt}
              onClick={() => {
                onTriggerEmote(ico, txt);
                onClose();
              }}
            >
              <span>{ico}</span>
            </button>
          ))}
        </div>
        <div className="red-divider" />
        <div className="red-sec-ico" title="小小英雄动作">🕺</div>
        <div className="red-action-col">
          {LEGEND_ACTIONS.map(([ico, lbl]) => (
            <button
              key={lbl}
              type="button"
              className="red-action-btn"
              onClick={() => {
                onTriggerEmote(ico, lbl);
                onClose();
              }}
            >
              <span>{ico}</span>
              <em>{lbl}</em>
            </button>
          ))}
        </div>
      </div>
      <div className="red-section stickers">
        <div className="red-sec-ico" title="萌趣表情">😊</div>
        <div className="red-grid stickers-row">
          {STICKER_EMOTES.map(([ico, txt]) => (
            <button
              key={txt}
              type="button"
              className="red-item-btn sticker"
              title={txt}
              onClick={() => {
                onTriggerEmote(ico, txt);
                onClose();
              }}
            >
              <span>{ico}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
