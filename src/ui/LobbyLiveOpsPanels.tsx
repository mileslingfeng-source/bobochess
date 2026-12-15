import React, { useEffect, useRef, useState } from 'react';
import {
  DAILY_QUESTS,
  PLAYER_TITLES,
} from '../shared/data/liveOpsCatalog';
import {
  onlineClient,
  type ChatMessageDto,
  type PlayerAccount,
} from '../services/onlineClient';
import { GameIcon, type GameIconName } from './GameVectorIcons';

export type LiveOpsModalTab = 'quests' | 'mail' | 'titles';

export function QuestsShopModal({
  open,
  initialTab = 'quests',
  account,
  onAccountUpdated,
  onClose,
}: {
  open: boolean;
  initialTab?: LiveOpsModalTab;
  account: PlayerAccount;
  onAccountUpdated: (acc: PlayerAccount) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<LiveOpsModalTab>(initialTab);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setToast(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const progressMap = account.questProgress ?? {};
  const claimedSet = new Set(account.claimedQuests ?? []);
  const unlockedTitles = new Set(account.unlockedTitles ?? ['title_rookie']);
  const mailbox = account.mailbox ?? [];

  const handleClaimQuest = async (questId: string) => {
    setBusyId(questId);
    setToast(null);
    try {
      const updated = await onlineClient.claimQuestReward(questId);
      onAccountUpdated({ ...updated });
      setToast({ kind: 'ok', text: '🎁 奖励领取成功！星钻与星币已发放至账户。' });
    } catch (err) {
      setToast({ kind: 'err', text: (err as Error).message || '领取失败' });
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimMail = async (mailId: string) => {
    setBusyId(mailId);
    setToast(null);
    try {
      const updated = await onlineClient.claimMail(mailId);
      onAccountUpdated({ ...updated });
      setToast({ kind: 'ok', text: '📬 邮件附件领取成功！' });
    } catch (err) {
      setToast({ kind: 'err', text: (err as Error).message || '领取邮件失败' });
    } finally {
      setBusyId(null);
    }
  };

  const handleEquipTitle = async (titleId: string) => {
    setBusyId(titleId);
    setToast(null);
    try {
      const updated = await onlineClient.equipTitle(titleId);
      onAccountUpdated({ ...updated });
      setToast({ kind: 'ok', text: '🏅 荣誉称号佩戴成功！已同步展示在大厅名片中。' });
    } catch (err) {
      setToast({ kind: 'err', text: (err as Error).message || '佩戴失败' });
    } finally {
      setBusyId(null);
    }
  };

  const tabMeta: Record<LiveOpsModalTab, { icon: GameIconName; title: string }> = {
    quests: { icon: 'gift', title: '赛季每日任务与悬赏' },
    mail: { icon: 'mail', title: '系统邮箱与福利补偿' },
    titles: { icon: 'medal', title: '弈士荣誉称号殿堂' },
  };

  return (
    <div className="mt-modal-backdrop" onClick={onClose} role="dialog" aria-label="星穹福利与典藏中心">
      <div className="mt-modal-card mt-liveops-card" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <div>
            <div className="mt-kicker">STARLIGHT QUESTS · 每日任务 · 系统邮箱 · 荣誉称号</div>
            <h2 className="gv-heading">
              <GameIcon name={tabMeta[tab].icon} size={18} color="#ffd866" />
              <span>{tabMeta[tab].title}</span>
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="lo-wallet-pill">
              <span className="gv-inline"><GameIcon name="gem" size={14} color="#72f2ff" /> {account.gems ?? 0}</span>
              <span className="gv-inline"><GameIcon name="gold" size={14} color="#ffd866" /> {account.goldCoins ?? 0}</span>
            </div>
            <button type="button" className="pc-close-btn" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        <div className="mt-tab-bar">
          <button type="button" className={tab === 'quests' ? 'active' : ''} onClick={() => setTab('quests')}>
            <GameIcon name="gift" size={14} /> 任务
          </button>
          <button type="button" className={tab === 'mail' ? 'active' : ''} onClick={() => setTab('mail')}>
            <GameIcon name="mail" size={14} /> 邮箱 {(account.unreadMailCount ?? 0) > 0 ? `(${account.unreadMailCount})` : ''}
          </button>
          <button type="button" className={tab === 'titles' ? 'active' : ''} onClick={() => setTab('titles')}>
            <GameIcon name="medal" size={14} /> 称号
          </button>
        </div>

        {toast && <div className={`lo-toast ${toast.kind}`}>{toast.text}</div>}

        {tab === 'quests' && (
          <div className="lo-quests-list">
            {DAILY_QUESTS.map((q) => {
              const cur = Math.min(q.target, progressMap[q.id] ?? 0);
              const claimed = claimedSet.has(q.id);
              const ready = cur >= q.target && !claimed;
              const pct = Math.round((cur / q.target) * 100);
              return (
                <div key={q.id} className={`lo-quest-row ${claimed ? 'claimed' : ready ? 'ready' : ''}`}>
                  <div className="lo-quest-icon">{q.icon}</div>
                  <div className="lo-quest-info">
                    <div className="lo-quest-top">
                      <strong>{q.title}</strong>
                      <span className="lo-quest-prog-num">
                        {cur} / {q.target}
                      </span>
                    </div>
                    <p>{q.description}</p>
                    <div className="lo-prog-track">
                      <div className="lo-prog-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="lo-quest-reward">
                    <div className="lo-reward-tags">
                      {q.rewardGems > 0 && <span>💎+{q.rewardGems}</span>}
                      {q.rewardGold > 0 && <span>🪙+{q.rewardGold}</span>}
                    </div>
                    <button
                      type="button"
                      disabled={!ready || busyId === q.id}
                      className={`lo-action-btn ${claimed ? 'done' : ready ? 'claimable' : ''}`}
                      onClick={() => void handleClaimQuest(q.id)}
                    >
                      {claimed ? '已领取' : busyId === q.id ? '领取中…' : ready ? '领取奖励' : '进行中'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'mail' && (
          <div className="lo-quests-list">
            {mailbox.length === 0 ? (
              <div className="muted-tip" style={{ textAlign: 'center', padding: 28 }}>
                邮箱空空如也，运营活动与版本补偿将第一时间送达此处！
              </div>
            ) : (
              mailbox.map((m) => (
                <div key={m.id} className={`lo-quest-row ${m.claimed ? 'claimed' : 'ready'}`}>
                  <div className="lo-quest-icon">{m.claimed ? '📭' : '📬'}</div>
                  <div className="lo-quest-info">
                    <div className="lo-quest-top">
                      <strong>{m.title}</strong>
                      <span className="lo-quest-prog-num">{m.senderName}</span>
                    </div>
                    <p>{m.body}</p>
                  </div>
                  <div className="lo-quest-reward">
                    <div className="lo-reward-tags">
                      {m.rewardGems > 0 && <span>💎+{m.rewardGems}</span>}
                      {m.rewardGold > 0 && <span>🪙+{m.rewardGold}</span>}
                    </div>
                    <button
                      type="button"
                      disabled={m.claimed || busyId === m.id}
                      className={`lo-action-btn ${m.claimed ? 'done' : 'claimable'}`}
                      onClick={() => void handleClaimMail(m.id)}
                    >
                      {m.claimed ? '已领取' : busyId === m.id ? '领取中…' : '领取附件'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'titles' && (
          <div className="lo-titles-grid">
            {PLAYER_TITLES.map((t) => {
              const unlocked = unlockedTitles.has(t.id);
              const equipped = (account.equippedTitleId || 'title_rookie') === t.id;
              return (
                <div key={t.id} className={`lo-title-card ${equipped ? 'equipped' : unlocked ? 'unlocked' : 'locked'}`}>
                  <div className="ltc-badge" style={{ color: t.color, borderColor: `${t.color}88` }}>
                    {t.icon} {t.name}
                  </div>
                  <p>{t.condition}</p>
                  <button
                    type="button"
                    disabled={!unlocked || equipped || busyId === t.id}
                    className={`lo-action-btn ${equipped ? 'done' : unlocked ? 'claimable' : ''}`}
                    onClick={() => void handleEquipTitle(t.id)}
                  >
                    {equipped ? '✓ 佩戴中' : unlocked ? '佩戴称号' : '未解锁'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const QUICK_EMOTES = ['🔥 冲分吃鸡！', '👑 求组队开黑', '🍀 祝大家三星五费！', '⚔️ 房主快开！'];

const ANIMATED_STICKERS: Array<{ id: string; token: string; icon: string; label: string; tone: string }> = [
  { id: 'fire', token: '[stk:fire]', icon: '🔥', label: '冲分吃鸡!', tone: '#fb923c' },
  { id: 'star', token: '[stk:star]', icon: '⭐', label: '三星五费!', tone: '#fde047' },
  { id: 'crown', token: '[stk:crown]', icon: '👑', label: '房主快开!', tone: '#f59e0b' },
  { id: 'lucky', token: '[stk:lucky]', icon: '🍀', label: '欧皇附体!', tone: '#4ade80' },
  { id: 'laugh', token: '[stk:laugh]', icon: '😂', label: '哈哈笑死!', tone: '#38bdf8' },
  { id: 'gg', token: '[stk:gg]', icon: '🤝', label: '精彩对决!', tone: '#c084fc' },
  { id: 'bolt', token: '[stk:bolt]', icon: '⚡', label: '准备好了!', tone: '#22d3ee' },
  { id: 'love', token: '[stk:love]', icon: '🎉', label: '必吃鸡!', tone: '#f472b6' },
];

const CHAT_EMOJIS = [
  '🔥', '👑', '🎉', '😂', '😎', '🫡', '💪', '⚡',
  '🍀', '❤️', '🏆', '⚔️', '🛡️', '💎', '🎲', '🚀',
  '✨', '🥳', '🤣', '😭', '😱', '🤯', '👏', '🙌',
];

function renderChatMessageContent(text: string) {
  const sticker = ANIMATED_STICKERS.find((s) => s.token === text.trim());
  if (sticker) {
    return (
      <span className="lcd-animated-sticker" style={{ borderColor: `${sticker.tone}88`, color: sticker.tone }}>
        <span className="lcd-stk-icon">{sticker.icon}</span>
        <strong>{sticker.label}</strong>
      </span>
    );
  }
  return <span className="lcd-text">{text}</span>;
}

export function LobbyChatDock({
  channel = 'lobby',
  title = '全服大厅聊天',
  inline = false,
  liveFeed = false,
  onChatSpeak,
}: {
  channel?: string;
  title?: string;
  inline?: boolean;
  liveFeed?: boolean;
  onChatSpeak?: (msg: ChatMessageDto) => void;
}) {
  const [expanded, setExpanded] = useState(inline || liveFeed);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState<'stickers' | 'emoji'>('stickers');
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const seededChannelRef = useRef<string | null>(null);
  const onChatSpeakRef = useRef(onChatSpeak);
  onChatSpeakRef.current = onChatSpeak;

  // Auto-close floating lobby chat drawer when clicking/tapping anywhere outside (liveFeed stays open!)
  useEffect(() => {
    if (inline || liveFeed || !expanded) return;
    const onOutsidePointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setExpanded(false);
        setEmojiOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutsidePointerDown, true);
    return () => document.removeEventListener('pointerdown', onOutsidePointerDown, true);
  }, [inline, expanded]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      const msgs = await onlineClient.fetchChatMessages(channel);
      if (!active) return;
      if (seededChannelRef.current !== channel) {
        seededChannelRef.current = channel;
        seenMsgIdsRef.current = new Set(msgs.map((m) => m.id));
      } else if (onChatSpeakRef.current) {
        for (const m of msgs) {
          if (!seenMsgIdsRef.current.has(m.id)) {
            seenMsgIdsRef.current.add(m.id);
            onChatSpeakRef.current(m);
          }
        }
      }
      setMessages(msgs);
    };
    void poll();
    const timer = window.setInterval(() => void poll(), inline ? 2500 : expanded ? 3500 : 12000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [channel, expanded, inline]);

  useEffect(() => {
    if ((expanded || inline) && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, expanded, inline]);

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? draft).trim();
    if (!text || sending) return;
    setSending(true);
    setErr('');
    try {
      const msg = await onlineClient.sendChatMessage(text, channel);
      seenMsgIdsRef.current.add(msg.id);
      setMessages((prev) => [...prev.slice(-49), msg]);
      onChatSpeakRef.current?.(msg);
      if (!textOverride) setDraft('');
    } catch (e) {
      setErr((e as Error).message || '发送失败');
    } finally {
      setSending(false);
    }
  };

  if (!inline && !liveFeed && !expanded) {
    const latest = messages[messages.length - 1];
    return (
      <button
        type="button"
        className="lobby-chat-pill"
        onClick={() => setExpanded(true)}
        title="展开实时聊天频道"
      >
        <span className="gv-inline"><GameIcon name="chat" size={14} color="#72e8ff" /> {title}</span>
        {latest && (
          <em className="lcp-preview">
            {latest.senderName}: {latest.text.slice(0, 18)}
          </em>
        )}
      </button>
    );
  }

  return (
    <div ref={dockRef} className={`lobby-chat-drawer ${inline ? 'is-room-inline' : ''} ${liveFeed ? 'is-live-feed' : ''}`}>
      {!liveFeed && (
        <div className="lcd-head">
          <span className="gv-inline"><GameIcon name="chat" size={14} color="#72e8ff" /> {title}</span>
          {!inline && (
            <button type="button" className="lcd-min-btn" onClick={() => setExpanded(false)}>
              收起 ▾
            </button>
          )}
        </div>
      )}
      <div className="lcd-messages" ref={listRef}>
        {messages.length === 0 ? (
          <div className="lcd-empty">暂无消息，发一条打个招呼吧！</div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="lcd-msg">
              <span className="lcd-rank">{m.senderRank}</span>
              <strong style={{ color: m.avatarColor }}>{m.senderName}:</strong>
              {renderChatMessageContent(m.text)}
            </div>
          ))
        )}
      </div>
      {emojiOpen && (
        <div className="lcd-emoji-popover">
          <div className="lcd-ep-tabs">
            <button
              type="button"
              className={emojiTab === 'stickers' ? 'active' : ''}
              onClick={() => setEmojiTab('stickers')}
            >
              动态表情
            </button>
            <button
              type="button"
              className={emojiTab === 'emoji' ? 'active' : ''}
              onClick={() => setEmojiTab('emoji')}
            >
              Emoji
            </button>
            <button
              type="button"
              className="lcd-ep-close"
              onClick={() => setEmojiOpen(false)}
              title="关闭表情面板"
              aria-label="关闭表情面板"
            >
              ✕
            </button>
          </div>
          {emojiTab === 'stickers' ? (
            <div className="lcd-sticker-grid">
              {ANIMATED_STICKERS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="lcd-sticker-pick"
                  style={{ borderColor: `${st.tone}55` }}
                  disabled={sending}
                  onClick={() => {
                    setEmojiOpen(false);
                    void handleSend(st.token);
                  }}
                >
                  <span className="lcd-stk-icon">{st.icon}</span>
                  <span>{st.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="lcd-emoji-grid">
              {CHAT_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setDraft((prev) => `${prev}${em}`.slice(0, 140))}
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {!liveFeed && (
        <div className="lcd-emotes">
          {QUICK_EMOTES.map((em) => (
            <button key={em} type="button" onClick={() => void handleSend(em)} disabled={sending}>
              {em}
            </button>
          ))}
        </div>
      )}
      {err && <div className="lcd-err">{err}</div>}
      <form
        className="lcd-form"
        onSubmit={(e) => {
          e.preventDefault();
          setEmojiOpen(false);
          void handleSend();
        }}
      >
        <button
          type="button"
          className={`lcd-emoji-toggle ${emojiOpen ? 'active' : ''}`}
          onClick={() => setEmojiOpen((v) => !v)}
          title="发送动态表情包与 Emoji"
        >
          😄
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="输入消息，回车发送…"
          maxLength={140}
        />
        {(!liveFeed || draft.trim().length > 0) && (
          <button type="submit" disabled={sending || !draft.trim()}>
            发送
          </button>
        )}
      </form>
    </div>
  );
}
