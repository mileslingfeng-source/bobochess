import React, { useEffect, useState } from 'react';
import {
  onlineClient,
  type PlayerAccount,
  type PrepRoomMember,
} from '../services/onlineClient';
import { eloToRank } from '../shared/core/rankSystem';

interface LobbyOverlayProps {
  open: boolean;
  initialTab?: LobbyTab;
  onClose: () => void;
  account: PlayerAccount;
  onAccountChange: (acc: PlayerAccount) => void;
  onStartSoloRanked: () => void;
  onEnterOnlineMatch: (gameRoomId: string) => void;
}

type LobbyTab = 'play' | 'rooms' | 'ranked' | 'account';

export function LobbyOverlay({
  open,
  initialTab = 'play',
  onClose,
  account,
  onAccountChange,
  onStartSoloRanked,
  onEnterOnlineMatch,
}: LobbyOverlayProps) {
  const [tab, setTab] = useState<LobbyTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);
  const [serverOnline, setServerOnline] = useState(false);
  const [leaderboard, setLeaderboard] = useState<PlayerAccount[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState(account.displayName);
  const [authError, setAuthError] = useState('');
  const [roomName, setRoomName] = useState('金卜卜8人排位房');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [prepMembers, setPrepMembers] = useState<PrepRoomMember[]>([]);
  const [prepRoomId, setPrepRoomId] = useState<string | null>(null);
  const [prepOwnerId, setPrepOwnerId] = useState('');

  useEffect(() => {
    if (!open) return;
    void onlineClient.checkHealth().then((ok) => setServerOnline(ok));
    void onlineClient.fetchLeaderboard().then((list) => setLeaderboard(list));
  }, [open, tab]);

  if (!open) return null;

  const handleRegister = async () => {
    setAuthError('');
    try {
      const acc = await onlineClient.register(username, password, nickname);
      onAccountChange(acc);
      setTab('play');
    } catch (err) {
      setAuthError((err as Error).message);
    }
  };

  const handleLogin = async () => {
    setAuthError('');
    try {
      const acc = await onlineClient.login(username, password);
      onAccountChange(acc);
      setTab('play');
    } catch (err) {
      setAuthError((err as Error).message);
    }
  };

  const handleGuest = async () => {
    const acc = await onlineClient.guestLogin(nickname);
    onAccountChange(acc);
    setTab('play');
  };

  const handleCreateRoom = async () => {
    setAuthError('');
    try {
      await onlineClient.createOrJoinPrepRoom(
        roomName,
        'ranked',
        (members, ownerId, rid) => {
          setPrepMembers(members);
          setPrepOwnerId(ownerId);
          setPrepRoomId(rid);
        },
        (gameRoomId) => {
          setPrepRoomId(null);
          onEnterOnlineMatch(gameRoomId);
        },
      );
    } catch (err) {
      setAuthError(`联机建房失败，请稍后重试：${(err as Error).message}`);
    }
  };

  const handleJoinRoom = async () => {
    if (!joinRoomId.trim()) return;
    setAuthError('');
    try {
      await onlineClient.joinPrepRoomById(
        joinRoomId.trim(),
        (members, ownerId, rid) => {
          setPrepMembers(members);
          setPrepOwnerId(ownerId);
          setPrepRoomId(rid);
        },
        (gameRoomId) => {
          setPrepRoomId(null);
          onEnterOnlineMatch(gameRoomId);
        },
      );
    } catch (err) {
      setAuthError(`加入房间失败：${(err as Error).message}`);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="lobby-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lobby-header">
          <div>
            <h2>⚔️ 金卜卜 · 星穹弈境 · 赛季大厅与天梯榜</h2>
            <div className="lobby-sub">
              {account.rank.icon} <strong style={{ color: account.rank.color }}>{account.rank.tierName} {account.rank.division}</strong>（{account.rank.lp} LP · Elo {account.elo}）
              {' · '}
              <span>{account.displayName}</span>
              {' · '}
              <span className={serverOnline ? 'srv-on' : 'srv-off'}>
                {serverOnline ? '🟢 联机大厅在线' : '🟡 单机对战模式'}
              </span>
            </div>
          </div>
          <button type="button" className="pc-close-btn" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="lobby-tabs">
          <button className={`btn ${tab === 'play' ? 'btn-active' : ''}`} onClick={() => setTab('play')}>🎮 排位对局</button>
          <button className={`btn ${tab === 'rooms' ? 'btn-active' : ''}`} onClick={() => setTab('rooms')}>🌐 联机房间</button>
          <button className={`btn ${tab === 'ranked' ? 'btn-active' : ''}`} onClick={() => setTab('ranked')}>🏆 天梯排位榜</button>
          <button className={`btn ${tab === 'account' ? 'btn-active' : ''}`} onClick={() => setTab('account')}>👤 账号系统</button>
        </div>

        {authError && <div className="lobby-error">⚠️ {authError}</div>}

        {tab === 'play' && (
          <div className="lobby-pane">
            <div className="lobby-cards">
              <div className="lobby-feature-card">
                <h3>👑 8人排位赛（1真人 + 7智能Bot）</h3>
                <p>完整 60 位英雄共享卡池 · 12 阵营 + 11 职业羁绊 · 36 件大件合成 · 小小英雄拾取白/蓝/金3D法球 · 3D共享选秀圆盘 · 排位 Elo/LP 实时结算。</p>
                <button className="btn btn-primary" onClick={onStartSoloRanked}>
                  ⚔️ 立即开局（秒开8人局）
                </button>
              </div>
              <div className="lobby-feature-card">
                <h3>🌐 多人在线联机房间</h3>
                <p>8 人联机排位房，支持邀请好友组队开黑或输入房间号直接加入，不足 8 人一键补齐智能对手！</p>
                <button className="btn btn-frost" onClick={() => setTab('rooms')}>
                  🚪 进入房间大厅
                </button>
              </div>
            </div>
            <div className="profile-stats-bar">
              <span>总对局：{account.gamesPlayed}</span>
              <span>吃鸡（第1名）：{account.wins}</span>
              <span>前四场次：{account.top4}</span>
              <span>当前段位：{account.rank.icon} {account.rank.tierName} {account.rank.division}</span>
            </div>
          </div>
        )}

        {tab === 'rooms' && (
          <div className="lobby-pane">
            {!prepRoomId ? (
              <div className="room-actions-grid">
                <div className="lobby-feature-card">
                  <h3>➕ 创建 8 人联机房间</h3>
                  <input
                    className="lobby-input"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="输入房间名称"
                  />
                  <button className="btn btn-primary" onClick={() => void handleCreateRoom()}>
                    创建房间
                  </button>
                </div>
                <div className="lobby-feature-card">
                  <h3>🔑 加入好友房间</h3>
                  <input
                    className="lobby-input"
                    value={joinRoomId}
                    onChange={(e) => setJoinRoomId(e.target.value)}
                    placeholder="输入房间 ID"
                  />
                  <button className="btn btn-frost" onClick={() => void handleJoinRoom()}>
                    加入房间
                  </button>
                </div>
              </div>
            ) : (
              <div className="prep-room-box">
                <div className="prep-room-top">
                  <strong>房间 ID：<code>{prepRoomId}</code>（发给好友即可加入 · {prepMembers.length}/8 人）</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-frost" onClick={() => onlineClient.fillPrepRoomWithBots()}>
                      🤖 一键补满Bot
                    </button>
                    <button className="btn btn-primary" onClick={() => onlineClient.startPrepRoomMatch()}>
                      ⚔️ 房主开始对局
                    </button>
                    <button
                      className="btn"
                      onClick={async () => {
                        await onlineClient.leavePrepRoom();
                        setPrepRoomId(null);
                      }}
                    >
                      退出房间
                    </button>
                  </div>
                </div>
                <div className="prep-members-grid">
                  {prepMembers.map((m) => {
                    const rk = eloToRank(m.elo);
                    return (
                      <div key={m.id} className="prep-member-card">
                        <span style={{ color: m.avatarColor, fontWeight: 800 }}>
                          {m.isBot ? '🤖' : '🧑'} {m.name} {m.id === prepOwnerId ? '👑' : ''}
                        </span>
                        <span style={{ fontSize: 11, color: rk.color }}>
                          {rk.icon} {rk.tierName} {rk.division} ({m.elo})
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'ranked' && (
          <div className="lobby-pane lb-esports-pane">
            {/* Heroic Top-3 Esports Podium (Gold #1 Throne Center, Silver #2 Left, Bronze #3 Right) */}
            {leaderboard.length >= 3 && (
              <div className="lb-podium-stage">
                {[1, 0, 2].map((rankIdx) => {
                  const p = leaderboard[rankIdx];
                  if (!p) return null;
                  const place = rankIdx + 1;
                  const winPct = p.gamesPlayed > 0 ? Math.round((p.wins / p.gamesPlayed) * 100) : 0;
                  return (
                    <div key={p.id} className={`lb-podium-card place-${place} ${p.id === account.id ? 'is-me' : ''}`}>
                      <div className="lb-podium-crown">
                        {place === 1 ? '👑 殿堂冠军 #1' : place === 2 ? '🥈 荣耀亚军 #2' : '🥉 荣耀季军 #3'}
                      </div>
                      <div className="lb-podium-avatar" style={{ borderColor: p.rank.color }}>
                        <img src="/assets/images/avatar-starter-crest.jpg" alt={p.displayName} />
                      </div>
                      <strong className="lb-podium-name">{p.displayName}</strong>
                      <div className="lb-podium-tier" style={{ color: p.rank.color }}>
                        {p.rank.icon} {p.rank.tierName} {p.rank.division}
                      </div>
                      <div className="lb-podium-stats">
                        <span>Elo <strong>{p.elo}</strong></span>
                        <span>胜率 <strong>{winPct}%</strong></span>
                        <span>吃鸡 <strong>{p.wins}</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* #4+ Sleek Ranked Ladder Cards */}
            <div className="leaderboard-table lb-cards-list">
              {leaderboard.slice(leaderboard.length >= 3 ? 3 : 0).map((p, i) => {
                const rankNum = (leaderboard.length >= 3 ? 4 : 1) + i;
                const winPct = p.gamesPlayed > 0 ? Math.round((p.wins / p.gamesPlayed) * 100) : 0;
                return (
                  <div key={p.id} className={`lb-row ${p.id === account.id ? 'lb-me' : ''}`}>
                    <span className="lb-rank">#{rankNum}</span>
                    <div className="lb-player-cell">
                      <img src="/assets/images/avatar-starter-crest.jpg" alt={p.displayName} className="lb-mini-av" />
                      <span className="lb-name">{p.displayName}</span>
                    </div>
                    <span className="lb-tier-pill" style={{ color: p.rank.color, borderColor: `${p.rank.color}55` }}>
                      {p.rank.icon} {p.rank.tierName} {p.rank.division}
                    </span>
                    <span className="lb-elo">Elo <strong>{p.elo}</strong></span>
                    <span className="lb-wins">吃鸡 {p.wins}/{p.gamesPlayed} ({winPct}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'account' && (
          <div className="lobby-pane">
            <div className="auth-form">
              <input
                className="lobby-input"
                placeholder="游戏昵称"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
              <input
                className="lobby-input"
                placeholder="用户名（注册/登录用）"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <input
                className="lobby-input"
                type="password"
                placeholder="密码（至少4位）"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary" onClick={() => void handleLogin()}>账号登录</button>
                <button className="btn btn-frost" onClick={() => void handleRegister()}>注册新账号</button>
                <button className="btn" onClick={() => void handleGuest()}>保存昵称/游客模式</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
