import React, { useMemo, useState } from 'react';
import type { LobbyPlayerSummary } from '../game/types';
import { onlineClient, type PlayerAccount } from '../services/onlineClient';
import { UNIT_CONFIG_MAP } from '../game/units';
import type { AugmentId } from '../shared/data/augments';
import { ChampionCardArt } from './ChampionCardArt';
import { ItemIconArt } from './ItemIconArt';

const LL_CARD_POOL = [
  { img: '/assets/images/ll-cards/ll-river.jpg', title: '星穹河灵' },
  { img: '/assets/images/ll-cards/ll-fox.jpg', title: '九尾星狐' },
  { img: '/assets/images/ll-cards/ll-dragon.jpg', title: '霓虹星龙' },
  { img: '/assets/images/ll-cards/ll-monkey.jpg', title: '齐天大圣' },
  { img: '/assets/images/ll-cards/ll-blade.jpg', title: '赤影剑灵' },
  { img: '/assets/images/ll-cards/ll-moon.jpg', title: '海月神灵' },
  { img: '/assets/images/ll-cards/ll-blossom.jpg', title: '莲华仙灵' },
  { img: '/assets/images/ll-cards/ll-mech.jpg', title: '星穹企鹅' },
];

export interface MatchSummaryModalProps {
  open: boolean;
  placement: number;
  eloDelta: number;
  roundLabel: string;
  streak: number;
  maxStreak?: number;
  finalLevel?: number;
  teamGoldValue?: number;
  activeTraits?: string[];
  ownedAugments?: AugmentId[];
  doubleJoyMode?: boolean;
  matchMvp?: { configId: string; name: string; totalDamage: number } | null;
  account: PlayerAccount;
  lobbyPlayers: LobbyPlayerSummary[];
  enteredFromRoom?: boolean;
  canContinueSpectate?: boolean;
  onContinueSpectate?: () => void;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export function MatchSummaryModal({
  open,
  placement,
  eloDelta,
  roundLabel,
  doubleJoyMode = false,
  lobbyPlayers,
  canContinueSpectate,
  onContinueSpectate,
  onPlayAgain,
  onReturnLobby,
}: MatchSummaryModalProps) {
  const [addedFriendIds, setAddedFriendIds] = useState<Record<string, boolean>>({});

  const rankedRows = useMemo(() => {
    return [...lobbyPlayers].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return (b.level ?? 1) - (a.level ?? 1);
    });
  }, [lobbyPlayers]);

  if (!open) return null;

  const modeLabel = doubleJoyMode ? '双倍快乐 2合1' : '星穹弈境';
  const lpText = eloDelta > 0 ? `+${eloDelta} 胜点` : eloDelta < 0 ? `${eloDelta} 胜点` : '';

  return (
    <div className="msm-tft-backdrop" role="dialog" aria-modal="true" aria-label="对局结算">
      <div className="msm-tft-shell">
        {/* Top Minimal Header (Matches Official TFT Mobile Screenshot 1) */}
        <div className="msm-tft-topbar">
          <button type="button" className="msm-tft-back" onClick={onReturnLobby} title="返回大厅">
            ←
          </button>
          <span className="msm-tft-mode">{modeLabel}</span>
          <span className="msm-tft-sep">|</span>
          <strong className={`msm-tft-place ${placement <= 4 ? 'top4' : ''}`}>
            第 {placement} 名
          </strong>
          {lpText && (
            <span className={`msm-tft-lp ${eloDelta >= 0 ? 'pos' : 'neg'}`}>{lpText}</span>
          )}
          <span className="msm-tft-sep">|</span>
          <span className="msm-tft-round">阶段 {roundLabel}</span>
        </div>

        {/* 8-Player Compact Visual Standings Rows */}
        <div className="msm-tft-rows">
          {rankedRows.slice(0, 8).map((p, idx) => {
            const rank = idx + 1;
            const ll = LL_CARD_POOL[idx % LL_CARD_POOL.length];
            const units = (p.boardPreview ?? []).slice(0, 9);
            const friendSent = Boolean(addedFriendIds[p.id]);
            return (
              <div
                key={p.id}
                className={`msm-tft-row rank-${rank <= 4 ? rank : 'low'} ${p.isHuman ? 'is-me' : ''}`}
              >
                <div className={`msm-rank-num r-${rank <= 3 ? rank : 'other'}`}>{rank}</div>
                <div className="msm-ll-thumb">
                  <img src={ll.img} alt={ll.title} />
                </div>
                <div className="msm-player-meta">
                  <div className="msm-player-name">{p.name.replace(' (你)', '')}</div>
                  <div className="msm-player-sub">
                    {ll.title} · Lv.{p.level}
                  </div>
                </div>
                <div className="msm-units-strip">
                  {units.map((u, uIdx) => {
                    const cfg = u.configId ? UNIT_CONFIG_MAP[u.configId] : undefined;
                    const cost = Math.max(1, Math.min(5, cfg?.cost ?? u.cost ?? 1)) as 1 | 2 | 3 | 4 | 5;
                    return (
                      <div key={`${p.id}_u_${uIdx}`} className={`msm-unit-tile cost-${cost}`} title={u.name}>
                        {u.star >= 2 && (
                          <span className={`msm-u-stars s-${u.star}`}>{'★'.repeat(u.star)}</span>
                        )}
                        <div className="msm-u-art">
                          {cfg ? (
                            <ChampionCardArt
                              configId={cfg.id}
                              role={cfg.role}
                              traits={cfg.traits}
                              cost={cost}
                            />
                          ) : (
                            <span>{u.name.slice(0, 2)}</span>
                          )}
                        </div>
                        {u.items && u.items.length > 0 && (
                          <div className="msm-u-items">
                            {u.items.slice(0, 3).map((iid, iIdx) => (
                              <ItemIconArt key={iIdx} itemId={iid} size={11} />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {!p.isHuman && (
                  <button
                    type="button"
                    className={`msm-add-btn ${friendSent ? 'sent' : ''}`}
                    disabled={friendSent}
                    title={friendSent ? '已发送好友申请' : '添加好友'}
                    onClick={() => {
                      setAddedFriendIds((prev) => ({ ...prev, [p.id]: true }));
                      void onlineClient.sendFriendRequest(p.id).catch(() => {});
                    }}
                  >
                    {friendSent ? '✓' : '+'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom-Right Official TFT Play Again Action Bar */}
        <div className="msm-tft-footer">
          {canContinueSpectate && onContinueSpectate && (
            <button type="button" className="msm-btn-ghost" onClick={onContinueSpectate}>
              👁 观战决赛圈
            </button>
          )}
          <button type="button" className="msm-btn-ghost" onClick={onReturnLobby}>
            返回大厅
          </button>
          <button type="button" className="msm-btn-play-again" onClick={onPlayAgain}>
            再玩一次
          </button>
        </div>
      </div>
    </div>
  );
}
