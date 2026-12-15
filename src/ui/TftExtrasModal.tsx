import React, { useEffect, useState } from 'react';
import {
  AUGMENT_DEFINITIONS,
  type AugmentId,
  type AugmentTier,
} from '../shared/data/augments';
import {
  ALL_CRAFT_COMPONENTS,
  ARTIFACT_ITEMS,
  combineComponents,
  EMBLEM_ITEMS,
  ITEM_DEFINITIONS,
  RADIANT_ITEMS,
  TACTICIAN_ITEMS,
  type ItemId,
} from '../shared/data/items';
import { AugmentEmblemSvg } from './AugmentEmblemSvg';
import { GameIcon, type GameIconName } from './GameVectorIcons';
import { ItemIconArt } from './ItemIconArt';

const BASE_COMPONENT_IDS: ItemId[] = [...ALL_CRAFT_COMPONENTS];

export function searchArmoryItems(query: string): ItemId[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return (Object.keys(ITEM_DEFINITIONS) as ItemId[]).filter((id) => {
    const d = ITEM_DEFINITIONS[id];
    return (
      d.name.toLowerCase().includes(q) ||
      d.shortName.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      d.id.toLowerCase().includes(q)
    );
  });
}

interface AugmentPickerModalProps {
  tier: AugmentTier | null;
  choices: Array<{ id: AugmentId; rerolled: boolean }> | null;
  activeTraitCount?: number;
  equippedUnitCount?: number;
  lowCostUnitCount?: number;
  onPick: (slotIndex: number) => void;
  onReroll: (slotIndex: number) => void;
}

const TIER_META: Record<AugmentTier, { label: string; tag: string; icon: GameIconName }> = {
  silver: { label: '白银星穹秘仪', tag: 'SILVER AUGMENT', icon: 'silverGem' },
  gold: { label: '黄金星穹秘仪', tag: 'GOLD AUGMENT', icon: 'goldStar' },
  prismatic: { label: '炫彩棱彩星穹秘仪', tag: 'PRISMATIC AUGMENT', icon: 'prismCrystal' },
};

const CAT_LABELS: Record<string, string> = {
  economy: '经济运营',
  items: '装备锻造',
  combat: '战力强化',
  special: '特殊规则',
};

export const AugmentPickerModal = React.memo(function AugmentPickerModal({
  tier,
  choices,
  activeTraitCount = 0,
  equippedUnitCount = 0,
  lowCostUnitCount = 0,
  onPick,
  onReroll,
}: AugmentPickerModalProps) {
  const [peekingBoard, setPeekingBoard] = useState(false);

  useEffect(() => {
    setPeekingBoard(false);
  }, [tier, choices?.length]);

  useEffect(() => {
    if (!tier || !choices || choices.length === 0 || peekingBoard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const idx = Number(e.key) - 1;
        if (choices[idx]) onPick(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tier, choices, peekingBoard, onPick]);

  if (!tier || !choices || choices.length === 0) return null;
  const meta = TIER_META[tier];

  const getBoardFitReason = (id: AugmentId): string | null => {
    if (id === 'stand_united' && activeTraitCount >= 3) return `已激活 ${activeTraitCount} 羁绊 · 极度契合`;
    if (id === 'cybernetic_implants' && equippedUnitCount >= 2) return `${equippedUnitCount} 名带装弈子即享加成`;
    if (id === 'featherweights' && lowCostUnitCount >= 2) return `${lowCostUnitCount} 名低费主力受益`;
    if ((id === 'tome_of_traits' || id === 'prismatic_emblem_crown') && activeTraitCount >= 2) {
      return '助力冲击棱彩大羁绊';
    }
    if (id === 'pandoras_items') return '散件/神器/纹章智能变装';
    if (id === 'tacticians_crown_aug' || id === 'new_recruit') return '突破人口上限 · 质变成型';
    if (id === 'rich_get_richer') return '利息上限飙升至 7 金';
    if (id === 'level_up' || id === 'high_end_shopping') return '抢先搜 4/5 费核心卡';
    return null;
  };

  if (peekingBoard) {
    return (
      <div className="augment-peek-dock">
        <button
          className={`augment-reopen-btn tier-${tier}`}
          onClick={() => setPeekingBoard(false)}
        >
          <GameIcon name={meta.icon} size={15} />
          <span>返回选择 {meta.label}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="augment-backdrop">
      <div className="augment-stage">
        <div className={`augment-heading tier-${tier}`}>
          <GameIcon name={meta.icon} size={22} />
          <span>选择一项 {meta.label}</span>
          <GameIcon name={meta.icon} size={22} />
        </div>

        <div className="augment-cards-row">
          {choices.map((slot, idx) => {
            const def = AUGMENT_DEFINITIONS[slot.id];
            if (!def) return null;
            return (
              <div key={`${slot.id}_${idx}`} className="augment-col">
                <button
                  type="button"
                  className={`augment-card tier-${def.tier}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onPick(idx);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPick(idx);
                  }}
                >
                  <div className="augment-emblem-holder">
                    <AugmentEmblemSvg augmentId={def.id} tier={def.tier} size={82} />
                  </div>
                  <div className="augment-card-title">{def.name}</div>
                  <p className="augment-card-desc">{def.description}</p>
                </button>
                <button
                  className="btn augment-reroll-btn"
                  disabled={slot.rerolled}
                  onClick={() => onReroll(idx)}
                >
                  {slot.rerolled ? (
                    <><GameIcon name="check" size={13} /> 已刷新</>
                  ) : (
                    <><GameIcon name="refresh" size={13} /> 刷新</>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="augment-footer-tools">
          <button
            className="augment-peek-btn"
            onClick={() => setPeekingBoard(true)}
          >
            <GameIcon name="eye" size={14} /> 观察棋盘
          </button>
        </div>
      </div>
    </div>
  );
}, (prev, next) => {
  if (prev.tier !== next.tier) return false;
  if (prev.choices === next.choices) return true;
  if (!prev.choices || !next.choices || prev.choices.length !== next.choices.length) return false;
  for (let i = 0; i < prev.choices.length; i++) {
    if (prev.choices[i].id !== next.choices[i].id || prev.choices[i].rerolled !== next.choices[i].rerolled) {
      return false;
    }
  }
  return true;
});

interface ItemRecipeModalProps {
  open: boolean;
  inventoryItems?: ItemId[];
  onCraftFromBag?: (a: ItemId, b: ItemId) => void;
  onClose: () => void;
}

export function ItemRecipeModal({ open, inventoryItems = [], onCraftFromBag, onClose }: ItemRecipeModalProps) {
  const [armoryTab, setArmoryTab] = useState<'recipes' | 'artifacts' | 'radiants' | 'emblems'>('recipes');
  const [selectedBase, setSelectedBase] = useState<ItemId>(BASE_COMPONENT_IDS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  if (!open) return null;

  const invCounts = new Map<ItemId, number>();
  for (const id of inventoryItems) {
    invCounts.set(id, (invCounts.get(id) ?? 0) + 1);
  }
  const canCraftFromBag = (a: ItemId, b: ItemId): boolean => {
    if (a === b) return (invCounts.get(a) ?? 0) >= 2;
    return (invCounts.get(a) ?? 0) >= 1 && (invCounts.get(b) ?? 0) >= 1;
  };
  const searchMatches = searchQuery.trim() ? searchArmoryItems(searchQuery) : [];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="recipe-modal" onClick={(e) => e.stopPropagation()}>
        <div className="recipe-header">
          <div>
            <h3 className="gv-heading"><GameIcon name="armory" size={18} color="#ffd866" /> 89 件全装备图鉴（成装 · 星穹铸铲/星穹秘釜转职 · 三冠冕 · 神器 · 光明武器）</h3>
            <div className="recipe-sub">
              拖拽散件可直接在装备栏合成大件、转职纹章或 +1 人口冠冕；当前背包可合成的配方已高亮支持一键合成。
            </div>
          </div>
          <button className="btn" onClick={onClose}>关闭 ✕</button>
        </div>

        {/* Global 89-Item Live Search Bar */}
        <div className="armory-search-bar">
          <input
            type="text"
            className="armory-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="模糊搜索全部 89 件装备（例：星穹铸铲、星穹秘釜、冠冕、暴击、重伤、回蓝、虚空、无尽…）"
          />
          {searchQuery && (
            <button type="button" className="armory-search-clear" onClick={() => setSearchQuery('')}>
              清空
            </button>
          )}
        </div>

        {searchQuery.trim() ? (
          <div className="recipe-grid">
            {searchMatches.length === 0 ? (
              <div className="muted-tip">未找到包含「{searchQuery}」的装备，试试「暴击 / 吸血 / 护盾 / 虚空」</div>
            ) : (
              searchMatches.map((id) => {
                const def = ITEM_DEFINITIONS[id];
                const craftableNow = def.recipe ? canCraftFromBag(def.recipe[0], def.recipe[1]) : false;
                return (
                  <div
                    key={id}
                    className={`recipe-row-card ${craftableNow ? 'is-craftable-now' : ''} ${
                      def.category === 'artifact'
                        ? 'is-artifact-row'
                        : def.category === 'radiant'
                          ? 'is-radiant-row'
                          : def.category === 'emblem'
                            ? 'is-emblem-row'
                            : ''
                    }`}
                  >
                    <div className="recipe-formula">
                      {def.recipe ? (
                        <>
                          <ItemIconArt itemId={def.recipe[0]} size={26} />
                          <span className="rf-op">+</span>
                          <ItemIconArt itemId={def.recipe[1]} size={26} />
                          <span className="rf-op">=</span>
                        </>
                      ) : null}
                      <ItemIconArt itemId={id} size={34} />
                    </div>
                    <div className="recipe-copy">
                      <strong>
                        {def.name}
                        {craftableNow && <em className="craftable-badge">✅ 背包可合</em>}
                      </strong>
                      <span>{def.description}</span>
                    </div>
                    {craftableNow && def.recipe && onCraftFromBag && (
                      <button
                        type="button"
                        className="recipe-quick-craft-btn"
                        onClick={() => onCraftFromBag(def.recipe![0], def.recipe![1])}
                      >
                        🔨 一键合成
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
        <>

        {/* 4-Category Armory Tabs */}
        <div className="armory-cat-tabs">
          <button
            className={`armory-cat-btn ${armoryTab === 'recipes' ? 'active' : ''}`}
            onClick={() => setArmoryTab('recipes')}
          >
            ⚔️ 合成配方 (10散件 · 55配方)
          </button>
          <button
            className={`armory-cat-btn is-art ${armoryTab === 'artifacts' ? 'active' : ''}`}
            onClick={() => setArmoryTab('artifacts')}
          >
            🔨 星锻神器 (12件)
          </button>
          <button
            className={`armory-cat-btn is-rad ${armoryTab === 'radiants' ? 'active' : ''}`}
            onClick={() => setArmoryTab('radiants')}
          >
            ✨ 光明武器 (12件)
          </button>
          <button
            className={`armory-cat-btn is-emb ${armoryTab === 'emblems' ? 'active' : ''}`}
            onClick={() => setArmoryTab('emblems')}
          >
            📖 转职纹章与冠冕 (19件)
          </button>
        </div>

        {armoryTab === 'recipes' && (
          <>
            <div className="recipe-base-tabs">
              {BASE_COMPONENT_IDS.map((compId) => {
                const def = ITEM_DEFINITIONS[compId];
                const bagCount = invCounts.get(compId) ?? 0;
                return (
                  <button
                    key={compId}
                    className={`recipe-base-btn ${selectedBase === compId ? 'active' : ''} ${bagCount > 0 ? 'has-in-bag' : ''}`}
                    onClick={() => setSelectedBase(compId)}
                  >
                    <ItemIconArt itemId={compId} size={24} />
                    <span>
                      {def.shortName}
                      {bagCount > 0 && <em className="bag-cnt-pip">×{bagCount}</em>}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="recipe-grid">
              {BASE_COMPONENT_IDS.map((partnerId) => {
                const craftedId = combineComponents(selectedBase, partnerId);
                const craftedDef = craftedId ? ITEM_DEFINITIONS[craftedId] : null;
                if (!craftedDef || !craftedId) return null;
                const craftableNow = canCraftFromBag(selectedBase, partnerId);
                return (
                  <div key={partnerId} className={`recipe-row-card ${craftableNow ? 'is-craftable-now' : ''}`}>
                    <div className="recipe-formula">
                      <ItemIconArt itemId={selectedBase} size={30} />
                      <span className="rf-op">+</span>
                      <ItemIconArt itemId={partnerId} size={30} />
                      <span className="rf-op">=</span>
                      <ItemIconArt itemId={craftedId} size={34} />
                    </div>
                    <div className="recipe-copy">
                      <strong>
                        {craftedDef.name}
                        {craftableNow && <em className="craftable-badge">✅ 背包可合</em>}
                      </strong>
                      <span>{craftedDef.description}</span>
                    </div>
                    {craftableNow && onCraftFromBag && (
                      <button
                        type="button"
                        className="recipe-quick-craft-btn"
                        onClick={() => onCraftFromBag(selectedBase, partnerId)}
                      >
                        🔨 一键合成
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {armoryTab === 'artifacts' && (
          <div className="recipe-grid">
            {ARTIFACT_ITEMS.map((id) => {
              const def = ITEM_DEFINITIONS[id];
              return (
                <div key={id} className="recipe-row-card is-artifact-row">
                  <ItemIconArt itemId={id} size={38} />
                  <div className="recipe-copy">
                    <strong className="art-name">{def.name}</strong>
                    <span>{def.description}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {armoryTab === 'radiants' && (
          <div className="recipe-grid">
            {RADIANT_ITEMS.map((id) => {
              const def = ITEM_DEFINITIONS[id];
              return (
                <div key={id} className="recipe-row-card is-radiant-row">
                  <ItemIconArt itemId={id} size={38} />
                  <div className="recipe-copy">
                    <strong className="rad-name">{def.name}</strong>
                    <span>{def.description}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {armoryTab === 'emblems' && (
          <div className="recipe-grid">
            {[...TACTICIAN_ITEMS, ...EMBLEM_ITEMS].map((id) => {
              const def = ITEM_DEFINITIONS[id];
              const craftableNow = def.recipe ? canCraftFromBag(def.recipe[0], def.recipe[1]) : false;
              return (
                <div
                  key={id}
                  className={`recipe-row-card ${craftableNow ? 'is-craftable-now' : ''} ${
                    def.category === 'tactician' ? 'is-radiant-row' : 'is-emblem-row'
                  }`}
                >
                  <div className="recipe-formula">
                    {def.recipe && (
                      <>
                        <ItemIconArt itemId={def.recipe[0]} size={26} />
                        <span className="rf-op">+</span>
                        <ItemIconArt itemId={def.recipe[1]} size={26} />
                        <span className="rf-op">=</span>
                      </>
                    )}
                    <ItemIconArt itemId={id} size={36} />
                  </div>
                  <div className="recipe-copy">
                    <strong className={def.category === 'tactician' ? 'rad-name' : 'emb-name'}>
                      {def.name}
                      {craftableNow && <em className="craftable-badge">✅ 背包可合</em>}
                    </strong>
                    <span>{def.description}</span>
                  </div>
                  {craftableNow && def.recipe && onCraftFromBag && (
                    <button
                      type="button"
                      className="recipe-quick-craft-btn"
                      onClick={() => onCraftFromBag(def.recipe![0], def.recipe![1])}
                    >
                      🔨 一键合成
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
}
