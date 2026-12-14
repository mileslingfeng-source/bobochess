import React, { useEffect, useRef, useState } from 'react';
import { computeCareerStats } from '../shared/core/rankSystem';
import { getPlayerAvatar, PLAYER_AVATARS } from '../shared/data/avatars';
import { LITTLE_LEGEND_MAP, LITTLE_LEGEND_RARITY_META, type LittleLegendSpeciesId } from '../shared/data/littleLegends';
import { getCachedLittleLegendPortrait, renderLittleLegendPortrait } from '../game/LittleLegendPreview3D';
import { onlineClient, type PlayerAccount } from '../services/onlineClient';
import { GoldenSpatulaLogoSvg, RankCrestSvg } from './TftVectors';

/**
 * Center-crop & compress user-uploaded image to a crisp 192x192 JPEG/WebP data URL (<= 45 KB).
 */
function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('请选择有效的图片文件（PNG / JPG / WebP）'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('无法解析该图片文件'));
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('浏览器不支持头像裁剪'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        if (dataUrl.length > 135_000) {
          resolve(canvas.toDataURL('image/jpeg', 0.65));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export type ProfileTab = 'profile' | 'security' | 'history';

interface ProfileCenterModalProps {
  open: boolean;
  initialTab?: ProfileTab;
  account: PlayerAccount;
  onClose: () => void;
  onAccountUpdated: (account: PlayerAccount) => void;
  onOpenAuthModal: (tab?: 'login' | 'register' | 'forgot') => void;
}

export function ProfileCenterModal({
  open,
  initialTab = 'profile',
  account,
  onClose,
  onAccountUpdated,
  onOpenAuthModal,
}: ProfileCenterModalProps) {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [displayName, setDisplayName] = useState(account.displayName);
  const [avatarId, setAvatarId] = useState(account.avatarId || PLAYER_AVATARS[0].id);
  const [customAvatarUrl, setCustomAvatarUrl] = useState(account.customAvatarUrl || '');
  const [legendPortraits, setLegendPortraits] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [phone, setPhone] = useState(account.phone || '');
  const [smsCodePlaceholder, setSmsCodePlaceholder] = useState('');
  const [smsHint, setSmsHint] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [historyModeFilter, setHistoryModeFilter] = useState<'all' | 'ranked' | 'double_joy'>('all');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setDisplayName(account.displayName);
      setAvatarId(account.avatarId || PLAYER_AVATARS[0].id);
      setCustomAvatarUrl(account.customAvatarUrl || '');
      setPhone(account.phone || '');
      // Pre-render real 3D portraits for the player's owned Little Legends
      const ownedIds = Object.keys(account.ownedLegends ?? {}) as LittleLegendSpeciesId[];
      for (const lid of ownedIds) {
        const star = account.ownedLegends?.[lid]?.star ?? 1;
        const cached = getCachedLittleLegendPortrait(lid, star);
        if (cached) {
          setLegendPortraits((p) => ({ ...p, [lid]: cached }));
        } else {
          void renderLittleLegendPortrait(lid, star).then((url) => {
            if (url) setLegendPortraits((p) => ({ ...p, [lid]: url }));
          });
        }
      }
      setSmsHint('');
      setError('');
      setNotice('');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [open, initialTab, account.displayName, account.avatarId, account.phone]);

  if (!open) return null;

  const activeLlSpecies = avatarId.startsWith('ll_') ? avatarId.slice(3) : '';
  const selectedAvatar = getPlayerAvatar(
    avatarId,
    customAvatarUrl,
    activeLlSpecies ? legendPortraits[activeLlSpecies] : undefined,
  );
  const renameCount = account.renameCount ?? 0;
  const renameCards = account.renameCards ?? 0;
  const nameChanged = displayName.trim() !== account.displayName;
  const needsRenameCard = nameChanged && renameCount >= 1 && renameCards < 1;

  const handleUploadCustomAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const dataUrl = await compressAvatarFile(file);
      setCustomAvatarUrl(dataUrl);
      setAvatarId('custom');
      setNotice('✨ 自定义头像已裁剪就绪，点击「保存资料」即可全服生效！');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleBuyRenameCard = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await onlineClient.buyRenameCard(1);
      onAccountUpdated(res.profile);
      setNotice('🎫 购买【改名卡】×1 成功（消耗 99 星券）！现在可以修改昵称了');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (displayName.trim().length < 2) {
      setError('昵称长度至少为 2 个字符');
      return;
    }
    setBusy(true);
    try {
      const updated = await onlineClient.updateProfile({
        displayName: displayName.trim(),
        avatarId,
        avatarColor: selectedAvatar.ringColor,
        customAvatarUrl: avatarId === 'custom' ? customAvatarUrl : undefined,
      });
      onAccountUpdated(updated);
      setNotice('✓ 个人资料与头像已保存并全服同步！');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestSmsPlaceholder = async () => {
    setError('');
    setSmsHint('');
    if (!phone.trim()) {
      setError('请先输入要绑定的手机号码');
      return;
    }
    setBusy(true);
    try {
      const res = await onlineClient.requestPhonePlaceholderCode(phone.trim());
      setSmsHint(res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleBindPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const updated = await onlineClient.updateProfile({ phone: phone.trim() });
      onAccountUpdated(updated);
      setNotice(
        phone.trim()
          ? '✓ 手机号码已成功预绑定！待短信通道正式上线后可一键完成短信校验。'
          : '✓ 已解除手机号码绑定。',
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newPassword.length < 6) {
      setError('新密码长度至少为 6 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('两次输入的新密码不一致');
      return;
    }
    setBusy(true);
    try {
      await onlineClient.changePassword(oldPassword, newPassword);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice('✓ 登录密码修改成功！');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    const guest = onlineClient.logout();
    onAccountUpdated(guest);
    onClose();
  };

  return (
    <div className="modal-backdrop profile-modal-backdrop" onClick={onClose}>
      <div className="profile-center-card" onClick={(e) => e.stopPropagation()}>
        <button className="pc-close-btn" onClick={onClose} aria-label="关闭个人中心">
          ✕
        </button>

        {/* Top Identity Banner */}
        <div className="pc-header">
          <div className="pc-avatar-hero" style={{ borderColor: selectedAvatar.ringColor }}>
            <img src={selectedAvatar.imageUrl} alt={account.displayName} />
          </div>
          <div className="pc-identity">
            <div className="pc-name-row">
              <h2>{account.displayName}</h2>
              <span className={`pc-account-tag ${account.isGuest ? 'guest' : 'formal'}`}>
                {account.isGuest ? '游客体验' : '正式账号'}
              </span>
              {account.phone && (
                <span className="pc-phone-tag">
                  📱 {account.phone.slice(0, 3)}****{account.phone.slice(-4)}
                </span>
              )}
            </div>
            <div className="pc-sub-row">
              <span>@{account.username}</span>
              <span>·</span>
              <span>{account.email || '未设置邮箱'}</span>
              <span>·</span>
              <span className="pc-gems">💎 {account.gems ?? 0}</span>
              <span className="pc-coins">🪙 {account.goldCoins ?? 0}</span>
            </div>
          </div>
          <div className="pc-rank-badge">
            <RankCrestSvg color={account.rank.color} size={40} />
            <div>
              <strong style={{ color: account.rank.color }}>
                {account.rank.tierName} {account.rank.division}
              </strong>
              <span>
                {account.rank.lp} LP · Elo {account.elo}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="pc-tabs">
          <button
            className={`pc-tab ${tab === 'profile' ? 'active' : ''}`}
            onClick={() => {
              setTab('profile');
              setError('');
              setNotice('');
            }}
          >
            🎨 个人资料与头像
          </button>
          <button
            className={`pc-tab ${tab === 'security' ? 'active' : ''}`}
            onClick={() => {
              setTab('security');
              setError('');
              setNotice('');
            }}
          >
            📱 手机绑定与安全
          </button>
          <button
            className={`pc-tab ${tab === 'history' ? 'active' : ''}`}
            onClick={() => {
              setTab('history');
              setError('');
              setNotice('');
            }}
          >
            🏆 历史战绩 ({account.gamesPlayed})
          </button>
        </div>

        {error && <div className="auth-alert is-error">⚠️ {error}</div>}
        {notice && <div className="auth-alert is-success">{notice}</div>}

        {/* TAB 1: Profile & Avatar Gallery */}
        {tab === 'profile' && (
          <form className="pc-body" onSubmit={handleSaveProfile}>
            <div className="pc-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <label className="pc-label" style={{ marginBottom: 0 }}>
                  游戏昵称（每个账号免费改名 1 次，之后需改名卡）
                </label>
                <span style={{ fontSize: 12, color: renameCount === 0 ? '#4ade80' : renameCards > 0 ? '#fde047' : '#fca5a5' }}>
                  {renameCount === 0
                    ? '✨ 首次免费改名可用'
                    : renameCards > 0
                      ? `🎫 持有改名卡 ×${renameCards}`
                      : '🔒 免费次数已用完（需 99 星券改名卡）'}
                </span>
              </div>
              <div className="pc-inline-input">
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={16}
                  placeholder="请输入 2~16 字昵称"
                />
                {needsRenameCard ? (
                  <button
                    className="btn btn-gold"
                    type="button"
                    disabled={busy}
                    onClick={() => void handleBuyRenameCard()}
                  >
                    🎫 购改名卡 (99星券)
                  </button>
                ) : (
                  <button className="btn btn-gold" type="submit" disabled={busy}>
                    {busy ? '保存中…' : '保存资料'}
                  </button>
                )}
              </div>
            </div>

            <div className="pc-section">
              <label className="pc-label">
                选择头像：初始弈士徽章 · 已解锁小小英雄 3D 头像 · 自定义上传（当前：{selectedAvatar.label}）
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => void handleUploadCustomAvatar(e)}
              />
              <div className="pc-avatar-grid">
                {/* 1. Custom Upload "+" Tile */}
                <button
                  type="button"
                  className={`pc-avatar-item ${avatarId === 'custom' ? 'active' : ''}`}
                  style={{
                    '--av-ring': '#ffd866',
                    borderStyle: customAvatarUrl ? 'solid' : 'dashed',
                  } as React.CSSProperties}
                  onClick={() => fileInputRef.current?.click()}
                  title="点击上传本地图片作为自定义头像（自动居中裁剪）"
                >
                  {customAvatarUrl ? (
                    <img src={customAvatarUrl} alt="自定义头像" />
                  ) : (
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        border: '2px dashed rgba(250,204,21,0.7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 24,
                        color: '#ffd866',
                        fontWeight: 800,
                      }}
                    >
                      +
                    </div>
                  )}
                  <span>{customAvatarUrl ? '更换自定义' : '上传头像'}</span>
                </button>

                {/* 2. Default Player Strategist Avatars (NO champion icons!) */}
                {PLAYER_AVATARS.map((av) => {
                  const active = av.id === avatarId;
                  return (
                    <button
                      type="button"
                      key={av.id}
                      className={`pc-avatar-item ${active ? 'active' : ''}`}
                      style={{ '--av-ring': av.ringColor } as React.CSSProperties}
                      onClick={() => setAvatarId(av.id)}
                    >
                      <img src={av.imageUrl} alt={av.label} />
                      <span>{av.label}</span>
                    </button>
                  );
                })}

                {/* 3. Owned Little Legend Exclusive 3D Avatars */}
                {(Object.keys(account.ownedLegends ?? {}) as LittleLegendSpeciesId[]).map((lid) => {
                  const spec = LITTLE_LEGEND_MAP[lid];
                  if (!spec) return null;
                  const avKey = `ll_${lid}`;
                  const active = avatarId === avKey;
                  const rColor = LITTLE_LEGEND_RARITY_META[spec.rarity].color;
                  return (
                    <button
                      type="button"
                      key={avKey}
                      className={`pc-avatar-item ${active ? 'active' : ''}`}
                      style={{ '--av-ring': rColor } as React.CSSProperties}
                      onClick={() => setAvatarId(avKey)}
                      title={`已拥有小小英雄专属头像：${spec.name}`}
                    >
                      <img
                        src={legendPortraits[lid] || '/assets/images/avatar-starter-crest.jpg'}
                        alt={spec.name}
                      />
                      <span>{spec.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pc-stats-strip">
              <div className="pc-stat-box">
                <strong>{account.gamesPlayed}</strong>
                <span>总对局</span>
              </div>
              <div className="pc-stat-box win">
                <strong>{account.wins}</strong>
                <span>登顶吃鸡</span>
              </div>
              <div className="pc-stat-box">
                <strong>{account.top4}</strong>
                <span>前四吃分</span>
              </div>
              <div className="pc-stat-box">
                <strong>
                  {account.gamesPlayed > 0
                    ? `${Math.round((account.top4 / account.gamesPlayed) * 100)}%`
                    : '0%'}
                </strong>
                <span>前四率</span>
              </div>
              <div className="pc-stat-box">
                <strong>
                  {account.history && account.history.length > 0
                    ? `#${(
                        account.history.reduce((s, h) => s + h.placement, 0) / account.history.length
                      ).toFixed(1)}`
                    : '-'}
                </strong>
                <span>场均名次</span>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: Phone Binding Placeholder & Password Security */}
        {tab === 'security' && (
          <div className="pc-body">
            <form className="pc-section pc-security-box" onSubmit={handleBindPhone}>
              <div className="pc-sec-head">
                <h4>📱 手机号码绑定</h4>
                <span className="pc-reserved-pill">账号安全绑定 · 支持提前绑定手机号</span>
              </div>
              <div className="pc-phone-grid">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="请输入 11 位中国大陆手机号或国际号码"
                  maxLength={20}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleRequestSmsPlaceholder}
                  disabled={busy}
                >
                  获取短信验证码
                </button>
              </div>
              <div className="pc-phone-grid">
                <input
                  value={smsCodePlaceholder}
                  onChange={(e) => setSmsCodePlaceholder(e.target.value)}
                  placeholder="短信验证码（当前可留空直接保存绑定）"
                  maxLength={6}
                />
                <button className="btn btn-gold" type="submit" disabled={busy}>
                  {busy ? '保存中…' : '保存绑定手机号'}
                </button>
              </div>
              {smsHint && <div className="pc-sms-hint">ℹ️ {smsHint}</div>}
            </form>

            {account.isGuest ? (
              <div className="pc-section pc-security-box">
                <h4>🔑 升级为正式账号</h4>
                <p className="pc-muted">
                  你当前为游客身份。注册或登录正式账号后可永久云端保存段位、昵称、头像、手机号绑定与战绩，并支持密码找回。
                </p>
                <div className="pc-action-row">
                  <button
                    className="btn btn-gold"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal('register');
                    }}
                  >
                    注册正式账号
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal('login');
                    }}
                  >
                    登录已有账号
                  </button>
                </div>
              </div>
            ) : (
              <form className="pc-section pc-security-box" onSubmit={handleChangePassword}>
                <h4>🔒 修改登录密码</h4>
                <div className="pc-pwd-grid">
                  <input
                    type="password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="请输入原密码"
                    required
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="新密码（至少 6 位）"
                    required
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="确认新密码"
                    required
                  />
                </div>
                <div className="pc-action-row">
                  <button className="btn btn-primary" type="submit" disabled={busy}>
                    确认修改密码
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal('forgot');
                    }}
                  >
                    忘记密码？去找回
                  </button>
                  <button type="button" className="btn btn-danger" onClick={handleLogout}>
                    退出当前账号
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: Match History + Career Analytics & Mode Filter */}
        {tab === 'history' && (() => {
          const allHist = account.history ?? [];
          const filteredHist = allHist.filter((m) => {
            if (historyModeFilter === 'all') return true;
            if (historyModeFilter === 'double_joy') return m.mode === 'double_joy';
            return m.mode !== 'double_joy';
          });
          const career = computeCareerStats(account.gamesPlayed, account.wins, account.top4, allHist);
          const recent10 = allHist.slice(0, 10);
          return (
            <div className="pc-body">
              {/* Career Analytics Summary Strip */}
              <div className="pc-career-strip">
                <div className="pcs-kpi">
                  <span>生涯吃鸡率</span>
                  <b className="kpi-gold">{career.winRatePct}%</b>
                  <small>{career.wins} / {career.gamesPlayed} 场</small>
                </div>
                <div className="pcs-kpi">
                  <span>前四上分率</span>
                  <b className="kpi-green">{career.top4RatePct}%</b>
                  <small>前四 {career.top4} 场</small>
                </div>
                <div className="pcs-kpi">
                  <span>近期平均排名</span>
                  <b className="kpi-cyan">{career.avgPlacement > 0 ? `#${career.avgPlacement}` : '—'}</b>
                  <small>近 {allHist.length} 局统计</small>
                </div>
                <div className="pcs-kpi pcs-trend">
                  <span>近 10 局走势</span>
                  <div className="pcs-trend-dots">
                    {recent10.length === 0 ? (
                      <small>暂无记录</small>
                    ) : (
                      recent10.map((m) => (
                        <em
                          key={m.id}
                          className={m.placement === 1 ? 't-win' : m.placement <= 4 ? 't-top4' : 't-bot4'}
                          title={`第 ${m.placement} 名 (${m.eloDelta >= 0 ? '+' : ''}${m.eloDelta} Elo)`}
                        >
                          {m.placement}
                        </em>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Mode Filter Tabs */}
              <div className="pc-hist-filter-bar">
                {(
                  [
                    ['all', `全部记录 (${allHist.length})`],
                    ['ranked', `⚔️ 排位赛 (${allHist.filter((m) => m.mode !== 'double_joy').length})`],
                    ['double_joy', `🎉 双倍快乐 (${allHist.filter((m) => m.mode === 'double_joy').length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`pc-hf-btn ${historyModeFilter === key ? 'active' : ''}`}
                    onClick={() => setHistoryModeFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filteredHist.length === 0 ? (
                <div className="pc-empty-history">
                  <GoldenSpatulaLogoSvg size={44} />
                  <p>
                    {allHist.length === 0
                      ? '暂无已结算的排位对局记录，快去星穹弈境开启你的首场吃鸡吧！'
                      : '该模式下暂无已结算的对局记录。'}
                  </p>
                </div>
              ) : (
                <div className="pc-history-list">
                  {filteredHist.map((m) => (
                    <div key={m.id} className={`pc-history-row ${m.placement <= 4 ? 'top4' : 'bot4'}`}>
                      <span className={`pc-place-pill p-${Math.min(m.placement, 5)}`}>
                        #{m.placement}
                      </span>
                      <div className="pc-hist-main">
                        <div className="pc-hist-title-row">
                          <span
                            className={`pc-mode-badge ${
                              m.mode === 'double_joy' ? 'mode-double-joy' : m.mode === 'ranked' ? 'mode-ranked' : 'mode-normal'
                            }`}
                          >
                            {m.mode === 'double_joy' ? '🎉 双倍快乐' : m.mode === 'ranked' ? '⚔️ 排位赛' : '🎮 匹配'}
                          </span>
                          <strong>{m.mode === 'double_joy' ? '8人双倍快乐' : m.mode === 'ranked' ? '8人排位赛' : '匹配对局'}</strong>
                        </div>
                        <span>{m.topComp.length > 0 ? m.topComp.join(' · ') : '星穹阵容'}</span>
                      </div>
                      <span className={`pc-delta ${m.eloDelta >= 0 ? 'pos' : 'neg'}`}>
                        {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta} Elo
                      </span>
                      <span className="pc-date">{new Date(m.playedAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
