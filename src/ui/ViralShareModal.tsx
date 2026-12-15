import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import posterBgUrl from '../assets/share-poster-bg.webp';
import { eloToRank } from '../shared/core/rankSystem';
import {
  onlineClient,
  type PlayerAccount,
  type ReferralSummaryDto,
} from '../services/onlineClient';
import { GameIcon } from './GameVectorIcons';

const PUBLIC_GAME_ORIGIN = 'https://game.salinna001.top';

export function buildCanonicalShareUrl(params: { refCode?: string; roomCode?: string }): string {
  const origin =
    typeof window !== 'undefined' &&
    window.location.origin.startsWith('https://') &&
    !window.location.hostname.includes('localhost')
      ? window.location.origin
      : PUBLIC_GAME_ORIGIN;
  const q = new URLSearchParams();
  if (params.roomCode) q.set('join', params.roomCode);
  if (params.refCode) q.set('ref', params.refCode);
  const qs = q.toString();
  return qs ? `${origin}/?${qs}` : `${origin}/`;
}

/**
 * Bulletproof cross-platform clipboard copy (works on PC, iOS Safari, iPadOS, Android Chrome & WeChat WebView!)
 */
export async function copyTextReliably(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

async function composeHdInvitePoster(opts: {
  playerName: string;
  rankTitle: string;
  inviteCode: string;
  shareUrl: string;
  roomCode?: string;
}): Promise<string> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');

  // 1. Load & draw 9:16 HD Key Art backdrop
  const bgImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('海报底图加载失败'));
    img.src = posterBgUrl;
  });
  ctx.drawImage(bgImg, 0, 0, W, H);

  // Subtle top & bottom readability vignettes
  const topGrad = ctx.createLinearGradient(0, 0, 0, 460);
  topGrad.addColorStop(0, 'rgba(5, 11, 26, 0.86)');
  topGrad.addColorStop(0.55, 'rgba(5, 11, 26, 0.42)');
  topGrad.addColorStop(1, 'rgba(5, 11, 26, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 460);

  const botGrad = ctx.createLinearGradient(0, 1280, 0, H);
  botGrad.addColorStop(0, 'rgba(5, 11, 26, 0)');
  botGrad.addColorStop(0.32, 'rgba(6, 14, 30, 0.78)');
  botGrad.addColorStop(1, 'rgba(4, 9, 22, 0.96)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, 1280, W, H - 1280);

  // 2. Top AAA Season Pill & Metallic Golden Game Title
  ctx.save();
  ctx.textAlign = 'center';
  drawRoundedRect(ctx, W / 2 - 280, 74, 560, 56, 28);
  ctx.fillStyle = 'rgba(10, 24, 52, 0.82)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.72)';
  ctx.stroke();

  ctx.font = '700 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText('✦ S1 公测盛典 · 网页免下载 3D 自走棋 ✦', W / 2, 111);

  // Main Golden Title with subtle shadow
  const titleGrad = ctx.createLinearGradient(0, 158, 0, 265);
  titleGrad.addColorStop(0, '#fffce3');
  titleGrad.addColorStop(0.5, '#ffd562');
  titleGrad.addColorStop(1, '#c9851e');
  ctx.shadowColor = 'rgba(255, 196, 62, 0.52)';
  ctx.shadowBlur = 28;
  ctx.font = '900 94px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = titleGrad;
  ctx.fillText('金卜卜 · 星穹弈境', W / 2, 244);
  ctx.shadowBlur = 0;

  ctx.font = '700 32px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#e5f2ff';
  ctx.fillText(
    opts.roomCode
      ? `好友组队开黑房 [${opts.roomCode}] · 扫码直接进房`
      : '60位英雄 · 8人真人联机 · 双倍快乐2合1追三星五费',
    W / 2,
    308,
  );
  ctx.restore();

  // 3. Bottom High-Contrast Viral Invitation & QR Card
  const cardX = 58;
  const cardY = 1410;
  const cardW = W - 116;
  const cardH = 428;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  const cardBg = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  cardBg.addColorStop(0, 'rgba(11, 24, 48, 0.94)');
  cardBg.addColorStop(1, 'rgba(17, 30, 58, 0.95)');
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 212, 102, 0.78)';
  ctx.stroke();

  // Left Invite Copy inside Card
  const leftX = cardX + 46;
  ctx.textAlign = 'left';

  // Inviter badge pill
  drawRoundedRect(ctx, leftX, cardY + 38, 410, 48, 24);
  ctx.fillStyle = 'rgba(255, 212, 102, 0.16)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 212, 102, 0.65)';
  ctx.stroke();
  ctx.font = '800 24px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffe28a';
  const safeName = opts.playerName.slice(0, 10);
  ctx.fillText(`👑 ${safeName} · ${opts.rankTitle}`, leftX + 20, cardY + 70);

  ctx.font = '900 44px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(opts.roomCode ? '喊你一起星穹开黑！' : '邀你一起登顶吃鸡！', leftX, cardY + 150);

  ctx.font = '700 28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#7ce8ff';
  ctx.fillText('🎁 扫码即领 200 星钻 + 800 星币', leftX, cardY + 206);

  // Invite Code Box
  drawRoundedRect(ctx, leftX, cardY + 236, 460, 74, 16);
  ctx.fillStyle = 'rgba(6, 14, 30, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(116, 216, 255, 0.55)';
  ctx.stroke();
  ctx.font = '700 24px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#9bb8d8';
  ctx.fillText('专属邀请码', leftX + 20, cardY + 281);
  ctx.font = '900 34px "Consolas", "PingFang SC", monospace';
  ctx.fillStyle = '#ffd866';
  ctx.fillText(opts.inviteCode, leftX + 168, cardY + 284);

  ctx.font = '600 23px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#a8c2df';
  ctx.fillText('长按识别或微信/相机扫码 · 点开即玩免安装', leftX, cardY + 362);

  ctx.font = '600 21px "Consolas", sans-serif';
  ctx.fillStyle = 'rgba(145, 185, 225, 0.72)';
  ctx.fillText('game.salinna001.top', leftX, cardY + 398);

  // Right Real Scannable QR Code with crisp white frame
  const qrBoxSize = 304;
  const qrX = cardX + cardW - qrBoxSize - 42;
  const qrY = cardY + (cardH - qrBoxSize) / 2 - 10;

  drawRoundedRect(ctx, qrX - 10, qrY - 10, qrBoxSize + 20, qrBoxSize + 20, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffd666';
  ctx.stroke();

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, opts.shareUrl, {
    width: qrBoxSize,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#081326', light: '#ffffff' },
  });
  ctx.drawImage(qrCanvas, qrX, qrY, qrBoxSize, qrBoxSize);

  ctx.textAlign = 'center';
  ctx.font = '800 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#ffe184';
  ctx.fillText('扫码立即开局', qrX + qrBoxSize / 2, qrY + qrBoxSize + 40);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.92);
}

interface ViralShareModalProps {
  open: boolean;
  onClose: () => void;
  account: PlayerAccount;
  roomCode?: string;
  onAccountUpdated?: (acc: PlayerAccount) => void;
}

export const ViralShareModal: React.FC<ViralShareModalProps> = ({
  open,
  onClose,
  account,
  roomCode,
  onAccountUpdated,
}) => {
  const [tab, setTab] = useState<'poster' | 'rewards'>('poster');
  const [summary, setSummary] = useState<ReferralSummaryDto | null>(null);
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [posterLoading, setPosterLoading] = useState(false);
  const [copyToast, setCopyToast] = useState('');
  const [bindCodeInput, setBindCodeInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadSummary = useCallback(async () => {
    const data = await onlineClient.fetchReferralSummary();
    if (data) setSummary(data);
  }, []);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    void loadSummary();
  }, [open, loadSummary]);

  const fallbackLetters = account.id
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .padEnd(6, 'X')
    .slice(0, 6);
  const inviteCode =
    summary?.inviteCode && /^[A-Z]{6}$/.test(summary.inviteCode)
      ? summary.inviteCode
      : fallbackLetters;
  const shareUrl = buildCanonicalShareUrl({ refCode: inviteCode, roomCode });
  const rank = eloToRank(account.elo);
  const rankLabel = `${rank.tierName}${rank.division ? ` ${rank.division}` : ''}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPosterLoading(true);
    void composeHdInvitePoster({
      playerName: account.displayName,
      rankTitle: rankLabel,
      inviteCode,
      shareUrl,
      roomCode,
    })
      .then((url) => {
        if (!cancelled) setPosterUrl(url);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPosterLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, account.displayName, rankLabel, inviteCode, shareUrl, roomCode]);

  if (!open) return null;

  const handleCopyLink = async () => {
    const copyPayload = roomCode
      ? `【金卜卜 · 星穹弈境】我在房间 ${roomCode} 等你开黑！点链接免下载直接进房：${shareUrl}（邀请码 ${inviteCode}，新人领200星钻+800星币）`
      : `【金卜卜 · 星穹弈境】超爽网页3D自走棋免下载即开即玩！点我专属链接加入立领200星钻+800星币：${shareUrl}（邀请码：${inviteCode}）`;
    const ok = await copyTextReliably(copyPayload);
    setCopyToast(ok ? '已复制专属邀请文案与链接！' : '请手动长按下方链接复制');
    window.setTimeout(() => setCopyToast(''), 2600);
  };

  const handleCopyPureUrl = async () => {
    const ok = await copyTextReliably(shareUrl);
    setCopyToast(ok ? '已复制直达链接！' : '复制失败，请手动复制');
    window.setTimeout(() => setCopyToast(''), 2200);
  };

  const handleDownloadPoster = () => {
    if (!posterUrl) return;
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = `金卜卜星穹弈境_邀新海报_${inviteCode}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setCopyToast('高清 9:16 海报已开始下载（手机端也可长按海报直接存图）');
    window.setTimeout(() => setCopyToast(''), 3000);
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      await handleCopyLink();
      return;
    }
    try {
      const shareData: ShareData = {
        title: '金卜卜 · 星穹弈境 — 3D 策略自走棋',
        text: `免下载即开即玩！用我的邀请码 ${inviteCode} 加入立领 200 星钻 + 800 星币！`,
        url: shareUrl,
      };
      if (posterUrl && typeof fetch === 'function' && typeof File !== 'undefined') {
        try {
          const blob = await (await fetch(posterUrl)).blob();
          const file = new File([blob], `jinbubu-poster-${inviteCode}.jpg`, { type: 'image/jpeg' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ ...shareData, files: [file] });
            return;
          }
        } catch {
          // Fallback to text/url share
        }
      }
      await navigator.share(shareData);
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleBindCode = async () => {
    if (!bindCodeInput.trim()) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await onlineClient.bindReferralCode(bindCodeInput.trim());
      onAccountUpdated?.(res.profile);
      setBindCodeInput('');
      setFeedback({
        kind: 'ok',
        text: `🎉 成功绑定好友【${res.inviterName}】，已到账 +${res.rewardGems} 星钻、+${res.rewardGold} 星币！`,
      });
      await loadSummary();
    } catch (err) {
      setFeedback({ kind: 'err', text: (err as Error).message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleClaimMilestone = async (targetCount: number) => {
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await onlineClient.claimReferralMilestone(targetCount);
      onAccountUpdated?.(res.profile);
      setFeedback({ kind: 'ok', text: `🎁 成功领取【邀 ${targetCount} 人】拉新里程碑豪礼！` });
      await loadSummary();
    } catch (err) {
      setFeedback({ kind: 'err', text: (err as Error).message });
    } finally {
      setActionBusy(false);
    }
  };

  const invitedCount = summary?.invitedCount ?? 0;
  const claimedSet = new Set(summary?.claimedMilestones ?? []);

  return (
    <div className="viral-modal-backdrop" onClick={onClose}>
      <div className="viral-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="viral-modal-head">
          <div className="viral-head-title">
            <GameIcon name="sparkles" size={18} color="#ffd866" />
            <div>
              <strong>邀新有礼</strong>
              <span>邀好友同玩，双方立领星钻与星币</span>
            </div>
          </div>
          <div className="viral-tabs">
            <button
              type="button"
              className={`viral-tab ${tab === 'poster' ? 'active' : ''}`}
              onClick={() => setTab('poster')}
            >
              <GameIcon name="star" size={13} /> 专属海报
            </button>
            <button
              type="button"
              className={`viral-tab ${tab === 'rewards' ? 'active' : ''}`}
              onClick={() => setTab('rewards')}
            >
              <GameIcon name="gift" size={13} /> 阶梯大奖 ({invitedCount})
            </button>
          </div>
          <button type="button" className="viral-close-btn" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>

        {copyToast && <div className="viral-toast">{copyToast}</div>}
        {feedback && (
          <div className={`viral-feedback ${feedback.kind === 'ok' ? 'is-ok' : 'is-err'}`}>
            {feedback.text}
          </div>
        )}

        {tab === 'poster' ? (
          <div className="viral-poster-layout">
            <div className="viral-poster-preview-wrap">
              {posterLoading || !posterUrl ? (
                <div className="viral-poster-loading">正在合成 1080×1920 高清海报与专属二维码…</div>
              ) : (
                <img
                  src={posterUrl}
                  alt="金卜卜 · 星穹弈境 9:16 邀新海报"
                  className="viral-poster-img"
                />
              )}
              <div className="viral-poster-hint">手机/iPad 可直接长按海报保存相册发微信/朋友圈</div>
            </div>

            <div className="viral-share-panel">
              <div className="viral-code-box">
                <span className="vcb-label">专属邀请码</span>
                <strong className="vcb-code">{inviteCode}</strong>
                <span className="vcb-sub">已邀 {invitedCount} 人</span>
              </div>

              <div className="viral-reward-chips-2">
                <div className="vrc-pill">
                  <span className="gv-inline"><GameIcon name="gift" size={12} color="#fbbf24" /> 新人礼</span>
                  <strong className="gv-inline">
                    +200 <GameIcon name="sparkles" size={11} color="#38bdf8" /> / +800 <GameIcon name="gold" size={11} color="#facc15" />
                  </strong>
                </div>
                <div className="vrc-pill">
                  <span className="gv-inline"><GameIcon name="crown" size={12} color="#fde047" /> 每邀 1 人</span>
                  <strong className="gv-inline">
                    +100 <GameIcon name="sparkles" size={11} color="#38bdf8" /> / +400 <GameIcon name="gold" size={11} color="#facc15" />
                  </strong>
                </div>
              </div>

              <div className="viral-action-bar-v2">
                <button type="button" className="viral-btn-primary" onClick={() => void handleCopyLink()}>
                  <GameIcon name="copy" size={13} /> 复制链接
                </button>
                <button
                  type="button"
                  className="viral-btn-secondary"
                  disabled={!posterUrl}
                  onClick={handleDownloadPoster}
                >
                  <GameIcon name="download" size={13} /> 保存海报
                </button>
                <button type="button" className="viral-btn-ghost" onClick={() => void handleNativeShare()}>
                  <GameIcon name="share" size={13} /> 分享
                </button>
              </div>

              <div className="viral-inline-milestones">
                <div className="vim-head">
                  <span className="gv-inline"><GameIcon name="trophy" size={12} color="#fde047" /> 阶梯大奖</span>
                  <button type="button" className="vim-link" onClick={() => setTab('rewards')}>
                    查看全部 →
                  </button>
                </div>
                <div className="vim-grid">
                  {(summary?.milestones ?? [
                    { targetCount: 1, label: '初露锋芒', rewardGems: 150, rewardGold: 600 },
                    { targetCount: 3, label: '星穹引路人', rewardGems: 400, rewardGold: 1500 },
                    { targetCount: 5, label: '弈境招募官', rewardGems: 800, rewardGold: 3000 },
                    { targetCount: 10, label: '传说召集令', rewardGems: 1800, rewardGold: 6000 },
                  ]).slice(0, 4).map((ms) => {
                    const reached = invitedCount >= ms.targetCount;
                    const claimed = claimedSet.has(ms.targetCount);
                    return (
                      <button
                        key={ms.targetCount}
                        type="button"
                        className={`vim-pill ${claimed ? 'is-claimed' : reached ? 'is-ready' : ''}`}
                        onClick={() => setTab('rewards')}
                      >
                        <span className="vim-step">邀 {ms.targetCount} 人</span>
                        <strong>💎+{ms.rewardGems}</strong>
                        <em>{claimed ? '已领' : reached ? '可领' : `差${ms.targetCount - invitedCount}人`}</em>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="viral-rewards-layout">
            <div className="viral-bind-card">
              <div className="vbc-head">
                <strong>🎁 填写好友邀请码 · 领新人见面礼 (+200 星钻 + 800 星币)</strong>
                {summary?.referredByName && (
                  <span className="vbc-done">已绑定邀请人：{summary.referredByName}</span>
                )}
              </div>
              {!summary?.referredByName && (
                <div className="vbc-form">
                  <input
                    value={bindCodeInput}
                    onChange={(e) =>
                      setBindCodeInput(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6))
                    }
                    placeholder="输入 6 位英文字母邀请码（如 KRMXTW）"
                    maxLength={6}
                    style={{ textTransform: 'uppercase' }}
                  />
                  <button type="button" disabled={actionBusy} onClick={() => void handleBindCode()}>
                    立即领取
                  </button>
                </div>
              )}
            </div>

            <div className="viral-milestone-grid">
              {(summary?.milestones ?? []).map((ms) => {
                const claimed = claimedSet.has(ms.targetCount);
                const ready = invitedCount >= ms.targetCount;
                return (
                  <div
                    key={ms.targetCount}
                    className={`viral-ms-card ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''}`}
                  >
                    <div className="vms-top">
                      <span className="vms-badge">邀 {ms.targetCount} 人</span>
                      <strong>{ms.label}</strong>
                    </div>
                    <div className="vms-rewards">
                      <span>💎 +{ms.rewardGems} 星钻</span>
                      <span>🪙 +{ms.rewardGold} 星币</span>
                      {ms.rewardTitleId && (
                        <span className="vms-title-tag">
                          👑 限定称号
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={claimed || !ready || actionBusy}
                      onClick={() => void handleClaimMilestone(ms.targetCount)}
                    >
                      {claimed
                        ? '✓ 已领取'
                        : ready
                          ? '立即领取'
                          : `进度 ${invitedCount}/${ms.targetCount}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {summary && summary.invitedUsers.length > 0 && (
              <div className="viral-invited-list">
                <div className="vil-title">最近受邀加入的新弈士（{summary.invitedUsers.length}）</div>
                <div className="vil-rows">
                  {summary.invitedUsers.slice(0, 12).map((u) => (
                    <div key={u.id} className="vil-row">
                      <strong>{u.displayName}</strong>
                      <span>{u.rankTitle}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
