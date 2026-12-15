import React, { useMemo, useState } from 'react';
import type { LobbyPlayerSummary } from '../game/types';
import { onlineClient, type PlayerAccount } from '../services/onlineClient';
import { UNIT_CONFIG_MAP } from '../game/units';
import type { AugmentId } from '../shared/data/augments';
import { getPlayerAvatar } from '../shared/data/avatars';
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
  streak,
  maxStreak,
  finalLevel,
  teamGoldValue,
  activeTraits,
  doubleJoyMode = false,
  matchMvp,
  account,
  lobbyPlayers,
  canContinueSpectate,
  onContinueSpectate,
  onPlayAgain,
  onReturnLobby,
}: MatchSummaryModalProps) {
  const [addedFriends, setAddedFriends] = useState<Record<string, boolean>>({});
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const rankedRows = useMemo(() => {
    return [...lobbyPlayers].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return (b.level ?? 1) - (a.level ?? 1);
    });
  }, [lobbyPlayers]);

  if (!open) return null;

  const modeLabel = doubleJoyMode ? '双倍快乐 · 2合1' : '星穹弈境 · 排位';
  const lpText = eloDelta > 0 ? `+${eloDelta} 胜点` : eloDelta < 0 ? `${eloDelta} 胜点` : '';
  const selfAvatar = getPlayerAvatar(account.avatarId);

  const handleAddFriend = async (p: LobbyPlayerSummary) => {
    if (addedFriends[p.id]) return;
    setAddedFriends((prev) => ({ ...prev, [p.id]: true }));
    const cleanName = p.name.replace(' (你)', '').trim();
    try {
      if (p.id && !p.id.startsWith('bot_') && !cleanName.endsWith('AI')) {
        await onlineClient.sendFriendRequest(p.id);
      }
    } catch {
      // Keep friendly optimistic check state even if already friends or bot
    }
  };

  const handleCopySummary = () => {
    const text = `《金卜卜 · 星穹弈境》${modeLabel} · 第${placement}名（阶段 ${roundLabel}${lpText ? ` · ${lpText}` : ''}）bobochess.top`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedNotice('战绩已复制');
    window.setTimeout(() => setCopiedNotice(null), 1800);
  };

  return (
    <div className="msm-pro-backdrop" role="dialog" aria-modal="true" aria-label="对局结算">
      <div className="msm-pro-shell">
        {/* Top Bar: Left Back + Mode + Rank + Stage | Right Utility Icon Buttons */}
        <header className="msm-pro-topbar">
          <div className="msm-pro-top-left">
            <button
              type="button"
              className="msm-pro-back-btn"
              onClick={onReturnLobby}
              title="返回大厅"
              aria-label="返回大厅"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
                <path
                  d="M12.5 6L6.5 12L12.5 18M18.5 6L12.5 12L18.5 18"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <span className="msm-pro-mode">{modeLabel}</span>
            <span className="msm-pro-divider" />
            <strong className={`msm-pro-place ${placement <= 4 ? 'is-top4' : ''}`}>
              第 {placement} 名
            </strong>
            {lpText && (
              <span className={`msm-pro-lp ${eloDelta >= 0 ? 'pos' : 'neg'}`}>{lpText}</span>
            )}
            <span className="msm-pro-divider" />
            <span className="msm-pro-stage">阶段 {roundLabel}</span>
            {copiedNotice && <span className="msm-pro-copied-tag">{copiedNotice}</span>}
          </div>

          <div className="msm-pro-top-right">
            <button
              type="button"
              className="msm-pro-tool-icon"
              onClick={handleCopySummary}
              title="复制战绩分享"
              aria-label="复制战绩分享"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
            {canContinueSpectate && onContinueSpectate && (
              <button
                type="button"
                className="msm-pro-tool-icon"
                onClick={onContinueSpectate}
                title="继续观战"
                aria-label="继续观战"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            )}
            <button
              type="button"
              className="msm-pro-tool-icon"
              onClick={onReturnLobby}
              title="返回大厅"
              aria-label="返回大厅"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5L12 3l9 7.5" />
                <path d="M5.5 9.5V20h13V9.5" />
              </svg>
            </button>
          </div>
        </header>

        {/* Main Body: Left 8-Player Standings Pills + Right Floating Pro Play-Again CTA */}
        <div className="msm-pro-body">
          <div className="msm-pro-rows">
            {rankedRows.slice(0, 8).map((p, idx) => {
              const rank = idx + 1;
              const ll = LL_CARD_POOL[idx % LL_CARD_POOL.length];
              const units = (p.boardPreview ?? []).slice(0, 9);
              const isMe = Boolean(p.isHuman);
              const avatarSrc = isMe ? selfAvatar.imageUrl : ll.img;
              const friendSent = Boolean(addedFriends[p.id]);
              return (
                <div
                  key={p.id}
                  className={`msm-pro-row rank-${rank <= 4 ? rank : 'low'} ${isMe ? 'is-me' : ''}`}
                >
                  {/* Rank Number + Masked Little Legend Card Splash + Framed Player Avatar */}
                  <div className={`msm-pro-banner r-${rank <= 4 ? rank : 'other'}`}>
                    <img className="msm-pro-ll-bg" src={ll.img} alt="" aria-hidden="true" />
                    <div className="msm-pro-ll-mask" aria-hidden="true" />
                    <span className="msm-pro-rank-num">{rank}</span>
                    <div className="msm-pro-avatar-ring">
                      <img src={avatarSrc} alt={p.name} />
                    </div>
                  </div>

                  {/* Player Nickname & Little Legend Title */}
                  <div className="msm-pro-meta">
                    <div className="msm-pro-name">{p.name.replace(' (你)', '')}</div>
                    <div className="msm-pro-sub">{ll.title}</div>
                  </div>

                  {/* Hexagon Level Crest */}
                  <div className="msm-pro-hex-lv" title={`等级 Lv.${p.level}`}>
                    <svg viewBox="0 0 26 28" width="22" height="24" fill="none" aria-hidden="true">
                      <polygon
                        points="13,1.5 24,7.8 24,20.2 13,26.5 2,20.2 2,7.8"
                        fill="rgba(10,18,32,0.92)"
                        stroke={isMe ? 'rgba(250,204,21,0.75)' : 'rgba(180,196,216,0.45)'}
                        strokeWidth="1.6"
                      />
                    </svg>
                    <span>{p.level}</span>
                  </div>

                  {/* Deployed Champion Roster with Star Badges & Equipped Items */}
                  <div className="msm-pro-units">
                    {units.map((u, uIdx) => {
                      const cfg = u.configId ? UNIT_CONFIG_MAP[u.configId] : undefined;
                      const cost = Math.max(1, Math.min(5, cfg?.cost ?? u.cost ?? 1)) as 1 | 2 | 3 | 4 | 5;
                      return (
                        <div key={`${p.id}_u_${uIdx}`} className={`msm-pro-unit cost-${cost}`} title={u.name}>
                          {u.star >= 2 && (
                            <span className={`msm-pro-stars s-${u.star}`}>{'★'.repeat(u.star)}</span>
                          )}
                          <div className="msm-pro-u-art">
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
                            <div className="msm-pro-u-items">
                              {u.items.slice(0, 3).map((iid, iIdx) => (
                                <ItemIconArt key={iIdx} itemId={iid} size={10} />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Pure "+" Icon Add-Friend Button (Zero Text!) */}
                  {!isMe && (
                    <button
                      type="button"
                      className={`msm-pro-add-friend ${friendSent ? 'is-sent' : ''}`}
                      onClick={() => void handleAddFriend(p)}
                      disabled={friendSent}
                      title={friendSent ? '已发送好友申请' : '添加好友'}
                      aria-label={friendSent ? '已发送好友申请' : '添加好友'}
                    >
                      {friendSent ? (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="9.5" cy="8" r="3.2" />
                          <path d="M3.5 19c.6-3 3-4.8 6-4.8s5.4 1.8 6 4.8" />
                          <path d="M18.5 8v6M15.5 11h6" />
                        </svg>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Column: PC Match Overview Panel (PC/Pad only) + Gold-Framed Play-Again CTA */}
          <aside className="msm-pro-side-col">
            <div className="msm-pro-pc-panel">
              <div className={`msm-pc-rank-hero ${placement === 1 ? 'is-first' : placement <= 4 ? 'is-top4' : ''}`}>
                <span className="msm-pc-rank-kicker">
                  {placement === 1 ? 'CHAMPION · 登顶吃鸡' : placement <= 4 ? 'TOP 4 · 成功上分' : 'MATCH COMPLETE'}
                </span>
                <div className="msm-pc-rank-big">第 {placement} 名</div>
                {lpText && (
                  <span className={`msm-pro-lp ${eloDelta >= 0 ? 'pos' : 'neg'}`}>{lpText}</span>
                )}
              </div>

              <div className="msm-pc-stats-grid">
                <div className="msm-pc-stat-box">
                  <span>最终等级</span>
                  <strong>Lv.{finalLevel ?? rankedRows.find((r) => r.isHuman)?.level ?? 1}</strong>
                </div>
                <div className="msm-pc-stat-box">
                  <span>最高连胜</span>
                  <strong>{Math.max(maxStreak ?? 0, Math.max(0, streak))} 连胜</strong>
                </div>
                <div className="msm-pc-stat-box">
                  <span>阵容价值</span>
                  <strong>{teamGoldValue ?? 0} 金</strong>
                </div>
                <div className="msm-pc-stat-box">
                  <span>结算阶段</span>
                  <strong>{roundLabel}</strong>
                </div>
              </div>

              {activeTraits && activeTraits.length > 0 && (
                <div className="msm-pc-traits-block">
                  <div className="msm-pc-block-title">激活羁绊</div>
                  <div className="msm-pc-trait-chips">
                    {activeTraits.slice(0, 6).map((t) => (
                      <span key={t} className="msm-pc-trait-chip">{t}</span>
                    ))}
                  </div>
                </div>
              )}

              {matchMvp && (
                <div className="msm-pc-mvp-row">
                  <span className="msm-pc-mvp-tag">MVP</span>
                  <strong className="msm-pc-mvp-name">{matchMvp.name}</strong>
                  <em className="msm-pc-mvp-dmg">{Math.round(matchMvp.totalDamage).toLocaleString()} 伤害</em>
                </div>
              )}
            </div>

            <div className="msm-pro-cta-dock">
              <button type="button" className="msm-pro-play-again" onClick={onPlayAgain}>
                <span className="msm-pro-play-inner">再玩一次</span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
