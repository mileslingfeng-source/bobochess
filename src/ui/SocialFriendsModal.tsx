import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getPlayerAvatar } from '../shared/data/avatars';
import {
  onlineClient,
  type ContactDirectoryDto,
  type DirectMessageDto,
  type FriendEntryDto,
  type PlayerAccount,
  type RoomInviteDto,
  type SocialStateDto,
} from '../services/onlineClient';
import { RankCrestSvg } from './TftVectors';

export type SocialTab = 'friends' | 'requests' | 'contacts';

const QUICK_DM_CHIPS = ['开黑来一把！', '拉我进房！', '这把上分稳了', 'GG 精彩对局！'];

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface SocialFriendsModalProps {
  open: boolean;
  initialTab?: SocialTab;
  account: PlayerAccount;
  socialState: SocialStateDto;
  activeRoomCode?: string | null;
  activeRoomName?: string;
  onRefreshSocial: () => Promise<void>;
  onAcceptRoomInvite: (invite: RoomInviteDto) => void;
  onSpectateFriend?: (matchId: string, friendId: string, friendName: string) => void;
  onClose: () => void;
}

export function SocialFriendsModal({
  open,
  initialTab = 'friends',
  account,
  socialState,
  activeRoomCode,
  activeRoomName,
  onRefreshSocial,
  onAcceptRoomInvite,
  onSpectateFriend,
  onClose,
}: SocialFriendsModalProps) {
  const [tab, setTab] = useState<SocialTab>(initialTab);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [dmMessages, setDmMessages] = useState<DirectMessageDto[]>([]);
  const [dmInput, setDmInput] = useState('');
  const [dmBusy, setDmBusy] = useState(false);

  const [contactQuery, setContactQuery] = useState('');
  const [contacts, setContacts] = useState<ContactDirectoryDto[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const dmScrollRef = useRef<HTMLDivElement | null>(null);

  const flashToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      void onRefreshSocial();
    }
  }, [open, initialTab, onRefreshSocial]);

  // Keep selected friend synced
  useEffect(() => {
    if (!open) return;
    if (
      socialState.friends.length > 0 &&
      (!selectedFriendId || !socialState.friends.some((f) => f.id === selectedFriendId))
    ) {
      setSelectedFriendId(socialState.friends[0].id);
    } else if (socialState.friends.length === 0) {
      setSelectedFriendId(null);
    }
  }, [open, socialState.friends, selectedFriendId]);

  // Load & poll 1-on-1 DM thread for selected friend
  useEffect(() => {
    if (!open || tab !== 'friends' || !selectedFriendId) return;
    let alive = true;
    const loadDm = async () => {
      try {
        const msgs = await onlineClient.fetchDirectMessages(selectedFriendId);
        if (!alive) return;
        setDmMessages(msgs);
        void onRefreshSocial();
      } catch {
        // ignore
      }
    };
    void loadDm();
    const timer = window.setInterval(() => void loadDm(), 2500);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [open, tab, selectedFriendId, onRefreshSocial]);

  useEffect(() => {
    if (dmScrollRef.current) {
      dmScrollRef.current.scrollTop = dmScrollRef.current.scrollHeight;
    }
  }, [dmMessages.length, selectedFriendId]);

  // Load Contacts directory whenever contacts tab opens or query changes
  const loadContacts = useCallback(async (q: string) => {
    setContactsLoading(true);
    try {
      const list = await onlineClient.searchContacts(q);
      setContacts(list);
    } finally {
      setContactsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || tab !== 'contacts') return;
    const timer = window.setTimeout(() => {
      void loadContacts(contactQuery);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [open, tab, contactQuery, loadContacts]);

  if (!open) return null;

  const selectedFriend: FriendEntryDto | null =
    socialState.friends.find((f) => f.id === selectedFriendId) ?? null;

  const handleSendDm = async (customText?: string) => {
    if (!selectedFriend) return;
    const text = (customText ?? dmInput).trim();
    if (!text) return;
    setDmBusy(true);
    try {
      const sent = await onlineClient.sendDirectMessage(selectedFriend.id, text);
      setDmMessages((prev) => [...prev, sent]);
      if (!customText) setDmInput('');
      void onRefreshSocial();
    } catch (err) {
      flashToast('err', (err as Error).message);
    } finally {
      setDmBusy(false);
    }
  };

  const handleSendFriendReq = async (targetId: string, targetName: string) => {
    setBusyId(targetId);
    try {
      const res = await onlineClient.sendFriendRequest(targetId, targetName, 'contacts');
      if (res.status === 'accepted') {
        flashToast('ok', `已与「${targetName}」互加为好友！`);
      } else if (res.status === 'already_friends') {
        flashToast('ok', `「${targetName}」已是你的好友`);
      } else {
        flashToast('ok', `已向「${targetName}」发送好友申请`);
      }
      await onRefreshSocial();
      await loadContacts(contactQuery);
    } catch (err) {
      flashToast('err', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondReq = async (reqId: string, accept: boolean, peerName: string) => {
    setBusyId(reqId);
    try {
      await onlineClient.respondFriendRequest(reqId, accept);
      flashToast('ok', accept ? `已同意「${peerName}」的好友申请` : `已拒绝「${peerName}」的好友申请`);
      await onRefreshSocial();
    } catch (err) {
      flashToast('err', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveFriend = async (friend: FriendEntryDto) => {
    if (!window.confirm(`确定要将「${friend.displayName}」移出好友列表吗？`)) return;
    setBusyId(friend.id);
    try {
      await onlineClient.removeFriend(friend.id);
      flashToast('ok', `已移除好友「${friend.displayName}」`);
      await onRefreshSocial();
    } catch (err) {
      flashToast('err', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleInviteFriendToRoom = async (friend: FriendEntryDto) => {
    if (!activeRoomCode) {
      flashToast('err', '请先创建或进入一个房间，再邀请好友加入');
      return;
    }
    setBusyId(`inv_${friend.id}`);
    try {
      await onlineClient.sendRoomInvite(friend.id, activeRoomCode, activeRoomName || `${account.displayName}的排位房`);
      flashToast('ok', `已向「${friend.displayName}」发送房间邀请！`);
    } catch (err) {
      flashToast('err', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondInvite = async (inv: RoomInviteDto, accept: boolean) => {
    setBusyId(inv.id);
    try {
      const updated = await onlineClient.respondRoomInvite(inv.id, accept);
      await onRefreshSocial();
      if (accept) {
        onClose();
        onAcceptRoomInvite(updated);
      } else {
        flashToast('ok', `已拒绝「${inv.fromUser.displayName}」的房间邀请`);
      }
    } catch (err) {
      flashToast('err', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const totalPendingBadges = socialState.pendingRequestCount + socialState.pendingInviteCount;

  return (
    <div className="mt-modal-backdrop" onClick={onClose} role="dialog" aria-label="好友与通讯录">
      <div className="mt-modal-card social-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <div>
            <div className="mt-kicker">STARLIGHT SOCIAL · 好友 · 私聊开黑</div>
            <h2>👥 星穹好友与私聊</h2>
          </div>
          <button type="button" className="pc-close-btn" onClick={onClose} aria-label="关闭好友窗口">
            ✕
          </button>
        </div>

        <div className="mt-tab-bar social-tabs">
          <button
            type="button"
            className={tab === 'friends' ? 'active' : ''}
            onClick={() => setTab('friends')}
          >
            好友与私聊 ({socialState.friends.length})
            {socialState.totalUnreadDm > 0 && <em className="social-tab-dot">{socialState.totalUnreadDm}</em>}
          </button>
          <button
            type="button"
            className={tab === 'requests' ? 'active' : ''}
            onClick={() => setTab('requests')}
          >
            申请与邀请
            {totalPendingBadges > 0 && <em className="social-tab-dot">{totalPendingBadges}</em>}
          </button>
        </div>

        {toast && <div className={`lo-toast ${toast.kind === 'err' ? 'is-err' : ''}`}>{toast.text}</div>}

        {/* === TAB 1: FRIENDS LIST + 1-ON-1 PRIVATE CHAT === */}
        {tab === 'friends' && (
          <div className="social-split-body">
            <div className="social-friend-sidebar">
              {socialState.friends.length === 0 ? (
                <div className="social-empty-box">
                  <div className="social-empty-icon">🤝</div>
                  <strong>还没有好友</strong>
                  <p>前往「全服通讯录」搜索昵称，或在对局结束后一键添加同局弈士！</p>
                  <button
                    type="button"
                    className="btn btn-gold btn-xs"
                    onClick={() => setTab('contacts')}
                  >
                    📒 打开全服通讯录
                  </button>
                </div>
              ) : (
                socialState.friends.map((f) => {
                  const av = getPlayerAvatar(f.avatarId);
                  const active = f.id === selectedFriendId;
                  return (
                    <div
                      key={f.id}
                      className={`social-friend-item ${active ? 'active' : ''}`}
                      onClick={() => setSelectedFriendId(f.id)}
                    >
                      <div className="sfi-avatar-wrap">
                        <img src={av.imageUrl} alt={f.displayName} style={{ borderColor: f.avatarColor }} />
                        <span className={`sfi-status-dot ${f.online ? 'on' : 'off'}`} />
                      </div>
                      <div className="sfi-info">
                        <div className="sfi-top">
                          <strong>{f.displayName}</strong>
                          {f.unreadCount > 0 && <em className="sfi-unread">{f.unreadCount}</em>}
                        </div>
                        <div className="sfi-sub">
                          <span style={{ color: f.rank.color }}>
                            {f.rank.tierName} {f.rank.division}
                          </span>
                          {f.inMatchId ? (
                            <span className="sfi-inmatch-tag">⚔️ 对局中 {f.inMatchStage || ''}</span>
                          ) : (
                            <span>· {f.online ? '在线' : '离线'}</span>
                          )}
                        </div>
                        {f.inMatchId && onSpectateFriend && (
                          <button
                            type="button"
                            className="sfi-spectate-btn"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onClose();
                              onSpectateFriend(f.inMatchId!, f.id, f.displayName);
                            }}
                          >
                            👁️ 观战好友战局
                          </button>
                        )}
                        {f.lastMessagePreview && (
                          <div className="sfi-preview">{f.lastMessagePreview}</div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="social-chat-pane">
              {!selectedFriend ? (
                <div className="social-empty-box">
                  <div className="social-empty-icon">💬</div>
                  <strong>选择一位好友开始私聊</strong>
                  <p>支持实时 1 对 1 好友聊天、快捷开黑喊话与直接发送房间组队邀请</p>
                </div>
              ) : (
                <>
                  <div className="scp-header">
                    <div className="scp-peer">
                      <img
                        src={getPlayerAvatar(selectedFriend.avatarId).imageUrl}
                        alt={selectedFriend.displayName}
                      />
                      <div>
                        <div className="scp-peer-name">
                          <strong>{selectedFriend.displayName}</strong>
                          <span className={`scp-online-pill ${selectedFriend.online ? 'on' : 'off'}`}>
                            {selectedFriend.online ? '● 在线' : '○ 离线'}
                          </span>
                        </div>
                        <div className="scp-peer-rank" style={{ color: selectedFriend.rank.color }}>
                          {selectedFriend.rank.tierName} {selectedFriend.rank.division} · Elo {selectedFriend.elo}
                        </div>
                      </div>
                    </div>
                    <div className="scp-actions">
                      {selectedFriend.inMatchId && onSpectateFriend && (
                        <button
                          type="button"
                          className="btn btn-frost btn-xs"
                          onClick={() => {
                            onClose();
                            onSpectateFriend(selectedFriend.inMatchId!, selectedFriend.id, selectedFriend.displayName);
                          }}
                        >
                          👁️ 观战 ({selectedFriend.inMatchStage || '对局中'})
                        </button>
                      )}
                      {activeRoomCode && (
                        <button
                          type="button"
                          className="btn btn-gold btn-xs"
                          disabled={busyId === `inv_${selectedFriend.id}`}
                          onClick={() => void handleInviteFriendToRoom(selectedFriend)}
                        >
                          📨 邀请进房
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-danger btn-xs"
                        disabled={busyId === selectedFriend.id}
                        onClick={() => void handleRemoveFriend(selectedFriend)}
                      >
                        移除
                      </button>
                    </div>
                  </div>

                  <div className="scp-messages" ref={dmScrollRef}>
                    {dmMessages.length === 0 ? (
                      <div className="scp-empty-msg">还没有聊天记录，发句招呼一起开黑上分吧！</div>
                    ) : (
                      dmMessages.map((m) => {
                        const mine = m.fromId === account.id;
                        return (
                          <div key={m.id} className={`scp-bubble-row ${mine ? 'mine' : 'theirs'}`}>
                            <div className="scp-bubble">
                              <span>{m.text}</span>
                              <time>{formatShortTime(m.sentAt)}</time>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="scp-quick-chips">
                    {QUICK_DM_CHIPS.map((txt) => (
                      <button
                        key={txt}
                        type="button"
                        disabled={dmBusy}
                        onClick={() => void handleSendDm(txt)}
                      >
                        {txt}
                      </button>
                    ))}
                  </div>

                  <form
                    className="scp-input-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendDm();
                    }}
                  >
                    <input
                      value={dmInput}
                      onChange={(e) => setDmInput(e.target.value)}
                      placeholder={`给 ${selectedFriend.displayName} 发送私聊消息…`}
                      maxLength={220}
                    />
                    <button type="submit" className="btn btn-gold btn-xs" disabled={dmBusy || !dmInput.trim()}>
                      发送
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* === TAB 2: INCOMING FRIEND REQUESTS & ROOM INVITES === */}
        {tab === 'requests' && (
          <div className="social-list-body">
            {socialState.incomingRoomInvites.length > 0 && (
              <div className="social-section">
                <div className="social-sec-title">🏰 收到的房间邀请 ({socialState.incomingRoomInvites.length})</div>
                {socialState.incomingRoomInvites.map((inv) => {
                  const av = getPlayerAvatar(inv.fromUser.avatarId);
                  return (
                    <div key={inv.id} className="social-row-card is-invite">
                      <img className="src-avatar" src={av.imageUrl} alt={inv.fromUser.displayName} />
                      <div className="src-info">
                        <strong>
                          {inv.fromUser.displayName}{' '}
                          <span className="src-tag invite">邀请你加入房间</span>
                        </strong>
                        <span>
                          房间：{inv.roomName}（房号 {inv.roomId}）
                        </span>
                      </div>
                      <div className="src-btns">
                        <button
                          type="button"
                          className="btn btn-gold btn-xs"
                          disabled={busyId === inv.id}
                          onClick={() => void handleRespondInvite(inv, true)}
                        >
                          ✓ 同意加入
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          disabled={busyId === inv.id}
                          onClick={() => void handleRespondInvite(inv, false)}
                        >
                          ✕ 拒绝
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="social-section">
              <div className="social-sec-title">
                📩 收到的好友申请 ({socialState.incomingFriendRequests.length})
              </div>
              {socialState.incomingFriendRequests.length === 0 ? (
                <div className="social-muted-line">暂无待处理的好友申请</div>
              ) : (
                socialState.incomingFriendRequests.map((req) => {
                  const av = getPlayerAvatar(req.peer.avatarId);
                  return (
                    <div key={req.id} className="social-row-card">
                      <img className="src-avatar" src={av.imageUrl} alt={req.peer.displayName} />
                      <div className="src-info">
                        <strong>
                          {req.peer.displayName}{' '}
                          <span className="src-tag">
                            {req.source === 'post_match' ? '同局结算申请' : '通讯录申请'}
                          </span>
                        </strong>
                        <span style={{ color: req.peer.rank.color }}>
                          {req.peer.rank.tierName} {req.peer.rank.division} · @{req.peer.username}
                        </span>
                      </div>
                      <div className="src-btns">
                        <button
                          type="button"
                          className="btn btn-gold btn-xs"
                          disabled={busyId === req.id}
                          onClick={() => void handleRespondReq(req.id, true, req.peer.displayName)}
                        >
                          ✓ 同意
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          disabled={busyId === req.id}
                          onClick={() => void handleRespondReq(req.id, false, req.peer.displayName)}
                        >
                          ✕ 拒绝
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {socialState.outgoingFriendRequests.length > 0 && (
              <div className="social-section">
                <div className="social-sec-title">
                  📤 我发出的申请 ({socialState.outgoingFriendRequests.length})
                </div>
                {socialState.outgoingFriendRequests.map((req) => {
                  const av = getPlayerAvatar(req.peer.avatarId);
                  return (
                    <div key={req.id} className="social-row-card">
                      <img className="src-avatar" src={av.imageUrl} alt={req.peer.displayName} />
                      <div className="src-info">
                        <strong>{req.peer.displayName}</strong>
                        <span>@{req.peer.username} · 等待对方同意</span>
                      </div>
                      <span className="src-pending-chip">⏳ 待确认</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* === TAB 3: CONTACTS DIRECTORY / PLAYER SEARCH === */}
        {tab === 'contacts' && (
          <div className="social-list-body">
            <div className="social-search-bar">
              <input
                value={contactQuery}
                onChange={(e) => setContactQuery(e.target.value)}
                placeholder="输入弈士昵称或账号搜索全服通讯录…"
              />
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => void loadContacts(contactQuery)}
              >
                🔍 搜索
              </button>
            </div>

            {contactsLoading ? (
              <div className="social-muted-line">正在检索星穹通讯录…</div>
            ) : contacts.length === 0 ? (
              <div className="social-muted-line">未找到匹配的弈士账号，换个关键词试试吧</div>
            ) : (
              <div className="social-contacts-grid">
                {contacts.map((c) => {
                  const av = getPlayerAvatar(c.avatarId);
                  return (
                    <div key={c.id} className="social-contact-card">
                      <div className="sfi-avatar-wrap">
                        <img src={av.imageUrl} alt={c.displayName} style={{ borderColor: c.avatarColor }} />
                        <span className={`sfi-status-dot ${c.online ? 'on' : 'off'}`} />
                      </div>
                      <div className="scc-info">
                        <strong>{c.displayName}</strong>
                        <div className="scc-rank">
                          <RankCrestSvg color={c.rank.color} size={14} />
                          <span style={{ color: c.rank.color }}>
                            {c.rank.tierName} {c.rank.division}
                          </span>
                          <span className="scc-user">@{c.username}</span>
                        </div>
                      </div>
                      {c.relation === 'friend' ? (
                        <span className="src-friend-chip">✓ 好友</span>
                      ) : c.relation === 'outgoing_pending' ? (
                        <span className="src-pending-chip">⏳ 已申请</span>
                      ) : c.relation === 'incoming_pending' ? (
                        <button
                          type="button"
                          className="btn btn-gold btn-xs"
                          onClick={() => setTab('requests')}
                        >
                          去同意
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-frost btn-xs"
                          disabled={busyId === c.id}
                          onClick={() => void handleSendFriendReq(c.id, c.displayName)}
                        >
                          ➕ 加好友
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* === ROOM FRIEND INVITE PICKER MODAL (USED INSIDE 8-SEAT ROOM) === */

interface RoomFriendInviteModalProps {
  open: boolean;
  roomCode: string;
  roomName: string;
  friends: FriendEntryDto[];
  onOpenContacts: () => void;
  onClose: () => void;
}

export function RoomFriendInviteModal({
  open,
  roomCode,
  roomName,
  friends,
  onOpenContacts,
  onClose,
}: RoomFriendInviteModalProps) {
  const [invitedIds, setInvitedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  if (!open) return null;

  const handleInvite = async (friend: FriendEntryDto) => {
    setBusyId(friend.id);
    setErrMsg('');
    try {
      await onlineClient.sendRoomInvite(friend.id, roomCode, roomName);
      setInvitedIds((prev) => ({ ...prev, [friend.id]: true }));
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-modal-backdrop" onClick={onClose} role="dialog" aria-label="邀请好友加入房间">
      <div className="sim-v2-card" onClick={(e) => e.stopPropagation()}>
        <div className="sim-v2-header">
          <div className="sim-v2-title-wrap">
            <span className="sim-v2-crest" aria-hidden="true">
              <svg viewBox="0 0 36 36" width="32" height="32">
                <defs>
                  <linearGradient id="simCrestGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>
                <polygon
                  points="18,2 32,10 32,26 18,34 4,26 4,10"
                  fill="rgba(250,204,21,0.14)"
                  stroke="url(#simCrestGold)"
                  strokeWidth="1.8"
                />
                <path
                  d="M11 18.5 L25 11.5 L20.5 25 L17.5 19.5 Z"
                  fill="url(#simCrestGold)"
                />
              </svg>
            </span>
            <div>
              <h2 className="sim-v2-title">邀请好友</h2>
              <div className="sim-v2-sub">{roomName}</div>
            </div>
          </div>
          <button type="button" className="sim-v2-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="sim-v2-code-banner">
          <div className="sim-v2-code-left">
            <span className="sim-v2-code-label">房号</span>
            <strong className="sim-v2-code-val">{roomCode}</strong>
          </div>
          <div className="sim-v2-code-actions">
            <button
              type="button"
              className={`sim-v2-pill ${codeCopied ? 'ok' : ''}`}
              onClick={() => {
                void navigator.clipboard?.writeText(roomCode).catch(() => {});
                setCodeCopied(true);
                window.setTimeout(() => setCodeCopied(false), 1800);
              }}
            >
              {codeCopied ? '已复制' : '复制房号'}
            </button>
            <button
              type="button"
              className={`sim-v2-pill gold ${linkCopied ? 'ok' : ''}`}
              onClick={() => {
                const url = `${window.location.origin}/?join=${encodeURIComponent(roomCode)}`;
                void navigator.clipboard?.writeText(url).catch(() => {});
                setLinkCopied(true);
                window.setTimeout(() => setLinkCopied(false), 1800);
              }}
            >
              {linkCopied ? '已复制链接' : '复制链接'}
            </button>
          </div>
        </div>

        {errMsg && <div className="lo-toast is-err">{errMsg}</div>}

        <div className="sim-v2-list">
          {friends.length === 0 ? (
            <div className="sim-v2-empty">
              <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
                <circle cx="24" cy="18" r="8" fill="none" stroke="#7dd3fc" strokeWidth="2.2" />
                <path d="M10 38 C12 30, 36 30, 38 38" fill="none" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <strong>暂无好友</strong>
              <button
                type="button"
                className="sim-v2-pill gold"
                onClick={() => {
                  onClose();
                  onOpenContacts();
                }}
              >
                添加好友
              </button>
            </div>
          ) : (
            friends.map((f) => {
              const av = getPlayerAvatar(f.avatarId);
              const sent = Boolean(invitedIds[f.id]);
              return (
                <div key={f.id} className="sim-v2-friend-card">
                  <div className="sim-v2-av-wrap">
                    <img src={av.imageUrl} alt={f.displayName} style={{ borderColor: f.avatarColor }} />
                    <span className={`sfi-status-dot ${f.online ? 'on' : 'off'}`} />
                  </div>
                  <div className="sim-v2-f-info">
                    <strong>{f.displayName}</strong>
                    <span style={{ color: f.rank.color }}>
                      {f.rank.tierName} {f.rank.division} · {f.online ? '在线' : '离线'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`sim-v2-invite-btn ${sent ? 'sent' : ''}`}
                    disabled={sent || busyId === f.id}
                    onClick={() => void handleInvite(f)}
                  >
                    {sent ? '已邀请' : busyId === f.id ? '发送中' : '邀请'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* === FLOATING REAL-TIME INCOMING ROOM INVITE POPUP === */

export function IncomingRoomInviteToast({
  invite,
  onAccept,
  onReject,
}: {
  invite: RoomInviteDto | null;
  onAccept: (invite: RoomInviteDto) => Promise<void>;
  onReject: (invite: RoomInviteDto) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  if (!invite) return null;
  const av = getPlayerAvatar(invite.fromUser.avatarId);

  return (
    <div className="incoming-invite-toast" role="alertdialog" aria-label="收到房间邀请">
      <div className="iit-top">
        <img src={av.imageUrl} alt={invite.fromUser.displayName} />
        <div className="iit-copy">
          <div className="iit-kicker">📨 收到好友房间邀请</div>
          <strong>{invite.fromUser.displayName}</strong>
          <span>邀请你加入【{invite.roomName}】</span>
        </div>
      </div>
      <div className="iit-actions">
        <button
          type="button"
          className="btn btn-gold btn-xs"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onAccept(invite);
            } finally {
              setBusy(false);
            }
          }}
        >
          ✓ 同意加入
        </button>
        <button
          type="button"
          className="btn btn-danger btn-xs"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onReject(invite);
            } finally {
              setBusy(false);
            }
          }}
        >
          ✕ 拒绝
        </button>
      </div>
    </div>
  );
}
