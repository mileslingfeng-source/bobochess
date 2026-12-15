import React from 'react';
import { COMMUNITY_LINKS } from '../shared/data/communityLinks';
import { GameIcon } from './GameVectorIcons';

export type ComplianceTabId = 'contact' | 'youth' | 'privacy' | 'about';

export interface LobbyComplianceModalProps {
  open: boolean;
  tab: ComplianceTabId;
  seasonTitle?: string;
  patchVersion?: string;
  onChangeTab: (tab: ComplianceTabId) => void;
  onClose: () => void;
}

export function TelegramPlaneSvg({ size = 15, color = '#38bdf8' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path
        d="M21.4 4.3L2.9 11.4c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 11-6.9c.5-.3 1-.1.6.2l-8.9 8-.3 4.9c.5 0 .7-.2 1-.5l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.8-.8l3.2-15.1c.3-1.3-.5-1.9-1.7-1.2z"
        fill={color}
      />
    </svg>
  );
}

export function LobbyComplianceModal({
  open,
  tab,
  seasonTitle = 'S1 · 星穹弈境公测赛季',
  patchVersion = 'v1.4.0',
  onChangeTab,
  onClose,
}: LobbyComplianceModalProps) {
  if (!open) return null;

  return (
    <div
      className="mt-modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="官方社群与合规中心"
    >
      <div className="mt-modal-card mt-compliance-card" onClick={(e) => e.stopPropagation()}>
        <div className="mt-modal-header">
          <div className="gv-heading">
            <GameIcon name="shield" size={18} color="#fde047" />
            <h2>官方社群与合规中心</h2>
          </div>
          <button type="button" className="pc-close-btn" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="compliance-lr-body">
          <nav className="compliance-nav" aria-label="合规中心栏目">
            <button
              type="button"
              className={tab === 'contact' ? 'active' : ''}
              onClick={() => onChangeTab('contact')}
            >
              <TelegramPlaneSvg size={14} color={tab === 'contact' ? '#fde047' : '#38bdf8'} />
              <span>社群与客服</span>
            </button>
            <button
              type="button"
              className={tab === 'youth' ? 'active' : ''}
              onClick={() => onChangeTab('youth')}
            >
              <GameIcon name="shield" size={14} color={tab === 'youth' ? '#fde047' : '#4ade80'} />
              <span>青少年保护</span>
            </button>
            <button
              type="button"
              className={tab === 'privacy' ? 'active' : ''}
              onClick={() => onChangeTab('privacy')}
            >
              <GameIcon name="lock" size={14} color={tab === 'privacy' ? '#fde047' : '#93c5fd'} />
              <span>隐私与协议</span>
            </button>
            <button
              type="button"
              className={tab === 'about' ? 'active' : ''}
              onClick={() => onChangeTab('about')}
            >
              <GameIcon name="sparkles" size={14} color={tab === 'about' ? '#fde047' : '#fcd34d'} />
              <span>关于我们</span>
            </button>
          </nav>

          <div className="compliance-workspace">
            {tab === 'contact' && (
              <div className="comp-cards-grid">
                <div className="comp-card is-highlight">
                  <div className="comp-card-head">
                    <span className="comp-icon-circle tg">
                      <TelegramPlaneSvg size={20} color="#38bdf8" />
                    </span>
                    <div>
                      <strong>官方 Telegram 玩家大群</strong>
                      <span>开黑组队 · 攻略交流 · 福利兑换码首发</span>
                    </div>
                  </div>
                  <a
                    className="comp-action-btn primary"
                    href={COMMUNITY_LINKS.telegramGroup}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <TelegramPlaneSvg size={14} color="#0b1324" />
                    <span>加入官方大群</span>
                  </a>
                </div>

                <div className="comp-card">
                  <div className="comp-card-head">
                    <span className="comp-icon-circle support">
                      <GameIcon name="chat" size={18} color="#fde047" />
                    </span>
                    <div>
                      <strong>官方 Telegram 专属客服 ({COMMUNITY_LINKS.telegramSupportHandle})</strong>
                      <span>账号找回 · 充值协助 · 违规举报 · 商务合作</span>
                    </div>
                  </div>
                  <a
                    className="comp-action-btn"
                    href={COMMUNITY_LINKS.telegramSupportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>联系 {COMMUNITY_LINKS.telegramSupportHandle}</span>
                  </a>
                </div>

                <div className="comp-card">
                  <div className="comp-card-head">
                    <span className="comp-icon-circle web">
                      <GameIcon name="globe" size={18} color="#a78bfa" />
                    </span>
                    <div>
                      <strong>官方网站与开源共建</strong>
                      <span>版本日志 · 开发者文档 · 社区共创</span>
                    </div>
                  </div>
                  <div className="comp-btn-row">
                    <a
                      className="comp-action-btn"
                      href="/official"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      官方网站
                    </a>
                    <a
                      className="comp-action-btn"
                      href={COMMUNITY_LINKS.githubRepo}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GitHub 仓库
                    </a>
                  </div>
                </div>
              </div>
            )}

            {tab === 'youth' && (
              <div className="comp-cards-grid">
                <div className="comp-card is-youth-banner">
                  <div className="comp-age-shield">
                    <strong>12+</strong>
                    <span>适龄提示</span>
                  </div>
                  <div className="comp-youth-meta">
                    <strong>本游戏适用于年满 12 周岁及以上的用户</strong>
                    <p>
                      《金卜卜 · 星穹弈境》是一款 3D 奇幻策略自走棋对战游戏，无写实血腥暴力内容，核心玩法侧重阵容策略、经济运营与逻辑思维。
                    </p>
                  </div>
                </div>

                <div className="comp-card">
                  <div className="comp-card-title">未成年人防沉迷与理性消费引导</div>
                  <ul className="comp-bullet-list">
                    <li>建议未成年人在监护人指导下合理安排娱乐时间，单次连续对局不超过 1 小时。</li>
                    <li>本游戏所有竞技数值 100% 公平免费，商城仅售外观与装饰品，请勿超出自身能力理性消费。</li>
                    <li>如家长需协助管理未成年人账号或申请消费核查，请直接联系官方客服 {COMMUNITY_LINKS.telegramSupportHandle}。</li>
                  </ul>
                </div>

                <div className="comp-card is-notice">
                  <div className="comp-card-title">健康游戏忠告</div>
                  <p className="comp-health-quote">
                    抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。
                  </p>
                </div>
              </div>
            )}

            {tab === 'privacy' && (
              <div className="comp-cards-grid two-col">
                <div className="comp-card">
                  <div className="comp-card-title">1. 数据最小化原则</div>
                  <p className="comp-desc">
                    仅收集维持联机对局、段位云同步与防作弊所必需的账号标识、对局战绩与网络延迟信息，不采集无关设备隐私。
                  </p>
                </div>
                <div className="comp-card">
                  <div className="comp-card-title">2. 加密传输与安全存储</div>
                  <p className="comp-desc">
                    全站强制 HTTPS/TLS 加密通信，账号口令采用高强度哈希加盐存储，严禁向任何无关第三方出售玩家数据。
                  </p>
                </div>
                <div className="comp-card">
                  <div className="comp-card-title">3. 公平竞技用户协议</div>
                  <p className="comp-desc">
                    严禁使用外挂脚本、恶意挂机刷分、辱骂骚扰或破坏服务器稳定的行为；违规账号将视情节处以禁言或封禁。
                  </p>
                </div>
                <div className="comp-card">
                  <div className="comp-card-title">4. 账号查询与注销权</div>
                  <p className="comp-desc">
                    玩家享有查询、更正及申请注销个人账号数据的权利，可通过官方客服 {COMMUNITY_LINKS.telegramSupportHandle} 提交核验办理。
                  </p>
                </div>
              </div>
            )}

            {tab === 'about' && (
              <div className="comp-cards-grid">
                <div className="comp-card is-highlight">
                  <div className="comp-card-head">
                    <span className="comp-icon-circle support">
                      <GameIcon name="trophy" size={18} color="#fde047" />
                    </span>
                    <div>
                      <strong>《金卜卜 · 星穹弈境》 BoboChess</strong>
                      <span>{seasonTitle} · {patchVersion}</span>
                    </div>
                  </div>
                  <p className="comp-desc">
                    基于 Babylon.js 3D WebGL 引擎与权威服务端同步架构打造的次世代跨端（PC / 平板 / 手机）8 人实时策略自走棋，即点即玩，60 FPS 流畅对战。
                  </p>
                </div>

                <div className="comp-card two-kv">
                  <div className="comp-kv">
                    <span>官方网站</span>
                    <strong>bobochess.top</strong>
                  </div>
                  <div className="comp-kv">
                    <span>官方客服</span>
                    <strong>Telegram {COMMUNITY_LINKS.telegramSupportHandle}</strong>
                  </div>
                  <div className="comp-kv">
                    <span>运行架构</span>
                    <strong>Web 3D · 跨端云同步 · 权威联机</strong>
                  </div>
                  <div className="comp-kv">
                    <span>版权与许可</span>
                    <strong>© 2026 BoboChess Studio · 原创美术与玩法</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
