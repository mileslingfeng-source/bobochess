import { useEffect, useState } from 'react';
import { GoldenSpatulaLogoSvg } from '../ui/TftVectors';
import {
  LITTLE_LEGEND_RARITY_META,
  LITTLE_LEGENDS,
  type LittleLegendSpeciesId,
} from '../shared/data/littleLegends';
import {
  getCachedLittleLegendPortrait,
  renderLittleLegendPortrait,
} from '../game/LittleLegendPreview3D';
import { RANK_TIERS } from '../shared/core/rankSystem';
import { CHAMPION_SKINS } from '../shared/data/championSkins';
import { COMMUNITY_LINKS } from '../shared/data/communityLinks';
import './official.css';

interface LiveConfigResp {
  seasonTitle?: string;
  patchVersion?: string;
  announcement?: string;
  announcementText?: string;
}

const FEATURED_LEGENDS: LittleLegendSpeciesId[] = [
  'xingqiong_long',
  'jiutian_huang',
  'kunpeng',
  'qinglong',
  'zhuque',
  'jiuweihu',
];

const FEATURED_CHAMPIONS = [
  { id: 'aatrox', name: '蚀剑·阿托', title: '星蚀古神剑魔 · 5费', tag: '三星灭世重劈' },
  { id: 'ahri', name: '九尾·灵狐', title: '九尾妖狐 · 4费', tag: '灵魄突袭法核' },
  { id: 'azir', name: '沙皇·阿泽', title: '沙漠皇帝 · 5费', tag: '多沙兵齐刺' },
  { id: 'veigar', name: '星魔·维格', title: '星灵大王 · 隐藏5费', tag: '满屏星陨毁灭' },
  { id: 'fizz', name: '潮灵·菲泽', title: '潮汐海灵 · 隐藏5费', tag: '三巨鲨吞天' },
  { id: 'kaisa', name: '星狩·卡汐', title: '虚空星狩 · 4费', tag: '星雨齐射' },
];

export function OfficialSiteApp() {
  const [liveCfg, setLiveCfg] = useState<LiveConfigResp>({
    seasonTitle: 'S1 · 星穹弈境公测赛季',
    patchVersion: 'v2.0.0 星穹典藏版',
    announcement: '28 只五阶小小英雄 · 16 款 3D 英雄皮肤 · 8 人全服公平排位现已开放！',
  });
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  const [activeNav, setActiveNav] = useState<'hero' | 'features' | 'legends' | 'ranked' | 'news'>('hero');

  useEffect(() => {
    document.title = '《金卜卜 · 星穹弈境》官方网站 — 3D 次世代策略自走棋';
    void fetch('/api/liveops/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { config?: LiveConfigResp } & LiveConfigResp | null) => {
        if (!data) return;
        const c = data.config ?? data;
        setLiveCfg((prev) => ({
          seasonTitle: c.seasonTitle || prev.seasonTitle,
          patchVersion: c.patchVersion || prev.patchVersion,
          announcement: c.announcementText || c.announcement || prev.announcement,
        }));
      })
      .catch(() => {});

    for (const id of FEATURED_LEGENDS) {
      const cached = getCachedLittleLegendPortrait(id, 3);
      if (cached) {
        setPortraits((p) => ({ ...p, [id]: cached }));
      } else {
        void renderLittleLegendPortrait(id, 3).then((url) => {
          if (url) setPortraits((p) => ({ ...p, [id]: url }));
        });
      }
    }
  }, []);

  const enterGame = () => {
    window.location.href = '/';
  };

  const scrollTo = (id: 'hero' | 'features' | 'legends' | 'ranked' | 'news') => {
    setActiveNav(id);
    document.getElementById(`off-${id}`)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="off-root">
      {/* Sticky AAA Top Navigation Bar (LoL / JinChanChan style) */}
      <header className="off-nav">
        <div className="off-nav-inner">
          <a className="off-brand" href="/official">
            <GoldenSpatulaLogoSvg size={36} />
            <div>
              <strong>金卜卜 · 星穹弈境</strong>
              <span>STARLIGHT CONVERGENCE</span>
            </div>
          </a>
          <nav className="off-links">
            <button type="button" className={activeNav === 'hero' ? 'active' : ''} onClick={() => scrollTo('hero')}>
              官网首页
            </button>
            <button type="button" className={activeNav === 'features' ? 'active' : ''} onClick={() => scrollTo('features')}>
              游戏特色
            </button>
            <button type="button" className={activeNav === 'legends' ? 'active' : ''} onClick={() => scrollTo('legends')}>
              小小英雄 & 棋子
            </button>
            <button type="button" className={activeNav === 'ranked' ? 'active' : ''} onClick={() => scrollTo('ranked')}>
              排位段位
            </button>
            <button type="button" className={activeNav === 'news' ? 'active' : ''} onClick={() => scrollTo('news')}>
              版本公告
            </button>
          </nav>
          <div className="off-nav-cta">
            <button type="button" className="off-play-btn" onClick={enterGame}>
              ⚔️ 立即免费开玩
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: Full-Viewport AAA Hero Banner */}
      <section id="off-hero" className="off-hero">
        <img className="off-hero-bg" src="/assets/images/official-hero.jpg" alt="金卜卜 · 星穹弈境 官方网站主视觉" />
        <div className="off-hero-vignette" />
        <div className="off-hero-content">
          <div className="off-season-pill">
            <span>✦ {liveCfg.seasonTitle}</span>
            <em>{liveCfg.patchVersion}</em>
          </div>
          <h1>
            执子星穹之上
            <br />
            <span>八人智弈巅峰对决</span>
          </h1>
          <p className="off-hero-sub">
            无需下载客户端 · 浏览器 60 FPS 原生 3D 自走棋体验。62 位高精手绘 3D 英雄、76 件神装与奥恩神器、28 只五阶小小英雄与 8 人全服公平排位，即刻开启属于你的三星五费传说！
          </p>
          <div className="off-hero-actions">
            <button type="button" className="off-cta-primary" onClick={enterGame}>
              <span>⚔️ 立即进入星穹弈境</span>
              <em>PC / 手机 / iPad 全端畅玩</em>
            </button>
            <button type="button" className="off-cta-secondary" onClick={() => scrollTo('features')}>
              探索核心玩法 ↓
            </button>
          </div>
          <div className="off-hero-metrics">
            <div>
              <strong>62+</strong>
              <span>3D 专属模型英雄</span>
            </div>
            <div>
              <strong>76</strong>
              <span>神装 / 光明 / 奥恩神器</span>
            </div>
            <div>
              <strong>28</strong>
              <span>五阶 3★ 进化小小英雄</span>
            </div>
            <div>
              <strong>{CHAMPION_SKINS.length}</strong>
              <span>局内实装 3D 典藏皮肤</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Core Gameplay Showcase */}
      <section id="off-features" className="off-section">
        <div className="off-sec-head">
          <span>CORE EXPERIENCE</span>
          <h2>媲美端游品质的 3D 策略自走棋</h2>
          <p>对标《星穹弈境》与《星穹弈境》正式服机制，打造丝滑零卡顿的次世代网页 3D 战场</p>
        </div>

        <div className="off-features-grid">
          <article className="off-feature-card">
            <div className="off-fc-media">
              <img src="/assets/images/official-hero.jpg" alt="8人全服实时排位" />
            </div>
            <div className="off-fc-body">
              <span className="off-fc-tag">权威联机 · 60 FPS 观战</span>
              <h3>8 人全服公平排位与实时切屏观战</h3>
              <p>
                服务端权威时钟、选秀 3 秒全局释放、真实主客场进退场仪式与本地 60 FPS 确定性观战推演，每一场博弈都流畅如丝。
              </p>
            </div>
          </article>

          <article className="off-feature-card">
            <div className="off-fc-media">
              <img src="/assets/images/summon-pack-box.jpg" alt="星穹盲盒与小小英雄" />
            </div>
            <div className="off-fc-body">
              <span className="off-fc-tag">28 只五阶神兽 · 三合一进化</span>
              <h3>星穹盲盒召唤与 1★~3★ 3D 形态进化</h3>
              <p>
                白普通至金传说五大阶位，新弈士登录即赠默认小小英雄与 3 个星穹盲盒！每包必出 5 件战利品并享三重保底，3★ 解锁神圣背环与炫光羽翼。
              </p>
            </div>
          </article>

          <article className="off-feature-card">
            <div className="off-fc-media">
              <img src="/assets/images/avatar-starter-crest.jpg" alt="深度羁绊与隐藏五费" />
            </div>
            <div className="off-fc-body">
              <span className="off-fc-tag">海克斯强化 · 隐藏 5 费</span>
              <h3>全套羁绊状态、海克斯强化与隐藏神卡</h3>
              <p>
                中毒、流血、破甲、破魔、破法全状态闭环，星灵全员 3★ 召唤隐藏 5 费【潮灵·菲泽】与【星魔·维格】，更有 3★ 5 费毁天灭地专属灭世大招。
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* SECTION 3: Featured Little Legends (Real 3D Portraits) & Champions */}
      <section id="off-legends" className="off-section off-section-dark">
        <div className="off-sec-head">
          <span>TACTICIANS & CHAMPIONS</span>
          <h2>传说小小英雄 · 3★ 圣兽形态一览</h2>
          <p>每一只小小英雄均具备独立 3D 模型、专属表情动作与 1★→2★→3★ 视觉蜕变</p>
        </div>

        <div className="off-legends-row">
          {FEATURED_LEGENDS.map((id) => {
            const spec = LITTLE_LEGENDS.find((l) => l.id === id);
            if (!spec) return null;
            const rMeta = LITTLE_LEGEND_RARITY_META[spec.rarity];
            return (
              <div key={id} className="off-legend-card" style={{ borderColor: `${rMeta.color}88` }}>
                <span className="off-lc-badge" style={{ color: rMeta.color }}>
                  {rMeta.badge} · ★★★
                </span>
                <div
                  className="off-lc-art"
                  style={{ background: `radial-gradient(circle, ${spec.auraHex}44, rgba(6,12,24,0.92) 72%)` }}
                >
                  {portraits[id] ? (
                    <img src={portraits[id]} alt={spec.name} />
                  ) : (
                    <img src="/assets/images/summon-pack-box.jpg" alt={spec.name} style={{ opacity: 0.4 }} />
                  )}
                </div>
                <strong>{spec.name}</strong>
                <em>{spec.starTitles[2]}</em>
              </div>
            );
          })}
        </div>

        <div className="off-sec-head" style={{ marginTop: 64 }}>
          <span>FEATURED ROSTER</span>
          <h2>核心五费与人气羁绊英雄</h2>
        </div>

        <div className="off-champs-row">
          {FEATURED_CHAMPIONS.map((c) => (
            <div key={c.id} className="off-champ-card">
              <img
                src={`/assets/champions/${c.id}.jpg?v=orig220`}
                alt={c.name}
                loading="lazy"
              />
              <div className="off-champ-info">
                <strong>{c.name}</strong>
                <span>{c.title}</span>
                <em>{c.tag}</em>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: Authentic 10-Tier Ranked System */}
      <section id="off-ranked" className="off-section">
        <div className="off-sec-head">
          <span>RANKED LADDER</span>
          <h2>十大段位荣光 · 官方大段不掉段保护</h2>
          <p>黑铁至最强王者完整天梯体系，青铜 IV 至超凡大师享大段位 0 胜点不掉段保护，每个赛季结算发放专属段位豪礼</p>
        </div>
        <div className="off-rank-strip">
          {RANK_TIERS.map((t) => (
            <div key={t.tierId} className="off-rank-pill" style={{ borderColor: `${t.color}66` }}>
              <span className="off-rp-icon">{t.icon}</span>
              <strong style={{ color: t.color }}>{t.tierName}</strong>
              <em>{t.seasonRewardDesc.split('·')[0]}</em>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 5: Live Announcement & Quick Launch CTA */}
      <section id="off-news" className="off-section off-cta-band">
        <div className="off-news-card">
          <span className="off-news-pill">📢 最新官方公告 · {liveCfg.patchVersion}</span>
          <h2>{liveCfg.seasonTitle} 现已盛大启幕</h2>
          <p>{liveCfg.announcement}</p>
          <div className="off-news-actions">
            <button type="button" className="off-cta-primary" onClick={enterGame}>
              <span>⚔️ 立即启动游戏</span>
              <em>输入兑换码 JINBUBU2026 领启航大礼</em>
            </button>
          </div>
        </div>
      </section>

      {/* Official Footer */}
      <footer className="off-footer">
        <div className="off-footer-inner">
          <div className="off-footer-brand">
            <GoldenSpatulaLogoSvg size={28} />
            <strong>《金卜卜 · 星穹弈境》官方网站</strong>
          </div>
          <p>© 2026 金卜卜星穹弈境工作室 · 3D 次世代策略自走棋 · 全端免下载即点即玩</p>
          <div className="off-footer-links">
            <a href="/">进入游戏大厅</a>
            <a href={COMMUNITY_LINKS.telegramGroup} target="_blank" rel="noopener noreferrer">
              ✈️ 官方 Telegram 玩家大群
            </a>
            <a href={COMMUNITY_LINKS.telegramSupportUrl} target="_blank" rel="noopener noreferrer">
              💬 官方客服 {COMMUNITY_LINKS.telegramSupportHandle}
            </a>
            <a href={COMMUNITY_LINKS.githubRepo} target="_blank" rel="noopener noreferrer">
              ⭐ GitHub 开源仓库
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
