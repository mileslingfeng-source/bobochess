import React, { useState } from 'react';
import { onlineClient, type PlayerAccount } from '../services/onlineClient';
import { GoldenSpatulaLogoSvg } from './TftVectors';

export type AuthTabMode = 'login' | 'register' | 'forgot';

interface AuthPortalModalProps {
  open: boolean;
  initialTab?: AuthTabMode;
  account: PlayerAccount;
  onClose: () => void;
  onAuthenticated: (account: PlayerAccount) => void;
}

function getPasswordStrength(pwd: string): { label: string; score: number; color: string } {
  if (!pwd) return { label: '未输入', score: 0, color: '#64748b' };
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { label: '弱', score: 1, color: '#ef4444' };
  if (score === 2) return { label: '中', score: 2, color: '#f59e0b' };
  return { label: '强', score: 3, color: '#22c55e' };
}

export function AuthPortalModal({
  open,
  initialTab = 'login',
  account,
  onClose,
  onAuthenticated,
}: AuthPortalModalProps) {
  const [tab, setTab] = useState<AuthTabMode>(initialTab);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // 2-Step Password Recovery state
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetCode, setResetCode] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [devCodeHint, setDevCodeHint] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!open) return null;

  const switchTab = (next: AuthTabMode) => {
    setTab(next);
    setErrorMsg('');
    setSuccessMsg('');
    if (next === 'forgot') {
      setResetStep(1);
      setResetCode('');
      setDevCodeHint('');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const acc = await onlineClient.login(identifier, password);
      onAuthenticated(acc);
      onClose();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (password !== confirmPwd) {
      setErrorMsg('两次输入的密码不一致');
      return;
    }
    setLoading(true);
    try {
      const acc = await onlineClient.register(identifier, password, displayName || identifier, email);
      onAuthenticated(acc);
      onClose();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await onlineClient.requestPasswordReset(identifier);
      setMaskedEmail(res.maskedEmail);
      setDevCodeHint(res.devCode);
      setResetStep(2);
      setSuccessMsg(`6 位安全验证码已发送至 ${res.maskedEmail}（10 分钟内有效）`);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (password !== confirmPwd) {
      setErrorMsg('两次输入的新密码不一致');
      return;
    }
    setLoading(true);
    try {
      await onlineClient.resetPassword(identifier, resetCode, password);
      setPassword('');
      setConfirmPwd('');
      setTab('login');
      setSuccessMsg('密码已重置成功！请使用新密码登录星穹弈境。');
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestQuick = async () => {
    setLoading(true);
    try {
      const acc = await onlineClient.guestLogin();
      onAuthenticated(acc);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const pwdStrength = getPasswordStrength(password);

  return (
    <div className="auth-portal-backdrop" onClick={onClose}>
      <div className="auth-portal-card" onClick={(e) => e.stopPropagation()}>
        <button className="auth-close-x" onClick={onClose} aria-label="关闭">
          ✕
        </button>

        {/* Brand Emblem */}
        <div className="auth-brand-head">
          <GoldenSpatulaLogoSvg size={44} />
          <div>
            <h2>金卜卜 · 星穹弈境</h2>
            <p>官方通行证 · 跨端段位云同步</p>
          </div>
        </div>

        {/* Logged-in Account Banner if already signed in */}
        {!account.isGuest && (
          <div className="auth-current-banner">
            <span>
              当前登录：<strong>{account.displayName}</strong> (@{account.username})
            </span>
            <button
              className="auth-logout-link"
              onClick={() => {
                const guest = onlineClient.logout();
                onAuthenticated(guest);
                setSuccessMsg('已退出当前通行证');
              }}
            >
              退出登录
            </button>
          </div>
        )}

        {/* Mode Tabs: ONLY Login & Register (Forgot Password opens as a dedicated sub-view on click!) */}
        {tab !== 'forgot' ? (
          <div className="auth-tabs">
            <button className={tab === 'login' ? 'active' : ''} onClick={() => switchTab('login')}>
              账号登录
            </button>
            <button className={tab === 'register' ? 'active' : ''} onClick={() => switchTab('register')}>
              注册账号
            </button>
          </div>
        ) : (
          <div className="auth-forgot-header">
            <button type="button" className="auth-back-login-btn" onClick={() => switchTab('login')}>
              ← 返回登录
            </button>
            <strong>找回通行证密码</strong>
          </div>
        )}

        {errorMsg && <div className="auth-alert err">⚠️ {errorMsg}</div>}
        {successMsg && <div className="auth-alert ok">✦ {successMsg}</div>}

        {/* === LOGIN FORM === */}
        {tab === 'login' && (
          <form className="auth-form" onSubmit={(e) => void handleLogin(e)}>
            <label className="auth-field">
              <span>通行证账号 / 绑定邮箱</span>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="输入用户名或邮箱（如 freljord_king）"
                required
              />
            </label>
            <label className="auth-field">
              <span>登录密码</span>
              <div className="auth-pwd-wrap">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="输入密码"
                  required
                />
                <button type="button" className="auth-eye-btn" onClick={() => setShowPwd((v) => !v)}>
                  {showPwd ? '🙈' : '👁'}
                </button>
              </div>
            </label>

            <div className="auth-helper-row">
              <button type="button" className="auth-text-link" onClick={() => switchTab('forgot')}>
                忘记密码？立即找回
              </button>
              <button type="button" className="auth-text-link" onClick={() => switchTab('register')}>
                还没有账号？立即注册
              </button>
            </div>

            <button className="auth-submit-btn" type="submit" disabled={loading}>
              {loading ? '正在安全验证…' : '立即登录通行证'}
            </button>
            <button type="button" className="auth-guest-btn" onClick={() => void handleGuestQuick()} disabled={loading}>
              游客免注册试玩
            </button>
          </form>
        )}

        {/* === REGISTER FORM === */}
        {tab === 'register' && (
          <form className="auth-form" onSubmit={(e) => void handleRegister(e)}>
            <div className="auth-grid-2">
              <label className="auth-field">
                <span>登录用户名 *</span>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="3~20位字母/数字"
                  required
                />
              </label>
              <label className="auth-field">
                <span>游戏内昵称</span>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="例如：星穹弈圣"
                />
              </label>
            </div>
            <label className="auth-field">
              <span>安全绑定邮箱（用于找回密码）*</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
              />
            </label>
            <div className="auth-grid-2">
              <label className="auth-field">
                <span>设置密码（至少 6 位）*</span>
                <div className="auth-pwd-wrap">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="字母与数字"
                    required
                  />
                  <button type="button" className="auth-eye-btn" onClick={() => setShowPwd((v) => !v)}>
                    {showPwd ? '🙈' : '👁'}
                  </button>
                </div>
              </label>
              <label className="auth-field">
                <span>确认密码 *</span>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="再次输入密码"
                  required
                />
              </label>
            </div>
            {password.length > 0 && (
              <div className="auth-pwd-meter">
                <div className="apm-bars">
                  {[1, 2, 3].map((lvl) => (
                    <span
                      key={lvl}
                      style={{ background: pwdStrength.score >= lvl ? pwdStrength.color : 'rgba(145,180,220,0.2)' }}
                    />
                  ))}
                </div>
                <span style={{ color: pwdStrength.color }}>密码强度：{pwdStrength.label}</span>
              </div>
            )}

            <button className="auth-submit-btn" type="submit" disabled={loading}>
              {loading ? '正在创建通行证…' : '完成注册并登录'}
            </button>
          </form>
        )}

        {/* === FORGOT PASSWORD (2-STEP RECOVERY) === */}
        {tab === 'forgot' &&
          (resetStep === 1 ? (
            <form className="auth-form" onSubmit={(e) => void handleRequestReset(e)}>
              <p className="auth-forgot-desc">
                请输入你注册时使用的<strong>通行证用户名或绑定邮箱</strong>，系统将向你的安全邮箱发送 6 位一次性重置验证码。
              </p>
              <label className="auth-field">
                <span>用户名 / 安全邮箱</span>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="例如：freljord_king 或邮箱"
                  required
                />
              </label>
              <button className="auth-submit-btn" type="submit" disabled={loading}>
                {loading ? '正在发送验证码…' : '获取 6 位安全验证码'}
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={(e) => void handleConfirmReset(e)}>
              <div className="auth-code-banner">
                <div>目标安全邮箱：<strong>{maskedEmail}</strong></div>
                {devCodeHint && (
                  <div className="auth-dev-code">
                    安全验证码已生成：<strong>{devCodeHint}</strong>
                  </div>
                )}
              </div>
              <label className="auth-field">
                <span>6 位验证码</span>
                <input
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="输入 6 位数字验证码"
                  maxLength={6}
                  required
                />
              </label>
              <label className="auth-field">
                <span>设置新密码（至少 6 位）</span>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="输入新密码"
                  required
                />
              </label>
              <label className="auth-field">
                <span>确认新密码</span>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="再次输入新密码"
                  required
                />
              </label>
              <div className="auth-grid-2">
                <button type="button" className="auth-guest-btn" onClick={() => setResetStep(1)}>
                  重新获取
                </button>
                <button className="auth-submit-btn" type="submit" disabled={loading}>
                  {loading ? '重置中…' : '确认重置密码'}
                </button>
              </div>
            </form>
          ))}
      </div>
    </div>
  );
}
