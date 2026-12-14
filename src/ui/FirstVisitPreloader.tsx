import { useEffect, useState } from 'react';
import { GoldenSpatulaLogoSvg } from './TftVectors';
import { getBgmTrackForScene } from '../game/bgmManifest';
import { CRITICAL_LL_CARD_URLS, CRITICAL_UI_ICON_URLS } from '../services/assetPreloader';

const PRELOAD_CACHE_KEY = 'jinbubu_preload_cache_v4';

const GAME_TIPS = [
  '💡 小贴士：保持 50 金币可吃满每回合 5 金币利息，连胜或连败同样提供额外经济加成！',
  '💡 小贴士：3 / 5 / 7 星灵全员 3★ 后，每回合将召唤隐藏 5 费【潮汐海灵·潮灵·菲泽】与【星灵大王·星魔·维格】！',
  '💡 小贴士：青铜 IV 至超凡大师段位享有大段 0 胜点不掉段保护，放心冲分！',
  '💡 小贴士：背包中的星穹召唤盲盒与改名卡支持直接双击图标快速使用！',
  '💡 小贴士：点击棋盘上的任意英雄可查看 1★ / 2★ / 3★ 完整技能倍率与推荐出装！',
  '💡 小贴士：每日登录签到支持 31 日连续豪礼，点击今日高亮格子即可一键领取！',
];

interface PreloadTask {
  url: string;
  kind: 'image' | 'audio';
  stage: string;
}

function buildPreloadTasks(): PreloadTask[] {
  const lobbyBgm = getBgmTrackForScene('lobby').url;
  const matchBgm = getBgmTrackForScene('match').url;
  return [
    { url: '/assets/arena-world-bg.jpg', kind: 'image', stage: '正在加载星穹大厅 3D 穹顶全景背景…' },
    { url: '/assets/images/official-hero.jpg', kind: 'image', stage: '正在加载星穹圣殿视觉背景…' },
    { url: '/assets/images/avatar-starter-crest.jpg', kind: 'image', stage: '正在加载弈士徽章与界面资源…' },
    { url: '/assets/images/summon-pack-box.jpg', kind: 'image', stage: '正在加载星穹藏品与盲盒贴图…' },
    ...CRITICAL_UI_ICON_URLS.map((url) => ({ url, kind: 'image' as const, stage: '正在预热局内精绘 UI 图标…' })),
    ...CRITICAL_LL_CARD_URLS.map((url) => ({ url, kind: 'image' as const, stage: '正在预热 8 位小小英雄专属插画卡…' })),
    { url: lobbyBgm, kind: 'audio', stage: '正在缓冲星穹大厅交响配乐…' },
    { url: matchBgm, kind: 'audio', stage: '正在缓冲赛季战场主题音乐…' },
    { url: '/assets/sfx/blade_slash.wav', kind: 'audio', stage: '正在预热战斗劈砍与打击音效…' },
    { url: '/assets/sfx/takedown_chime.wav', kind: 'audio', stage: '正在预热击杀与连胜特效音频…' },
    { url: '/assets/sfx/arcane_cast.wav', kind: 'audio', stage: '正在预热法术施放与暴击音效…' },
    { url: '/assets/sfx/heavy_cleave.wav', kind: 'audio', stage: '正在预热英雄技能音频资源…' },
    { url: '/assets/sfx/starlight_beam.wav', kind: 'audio', stage: '正在预热星光技能音频资源…' },
    { url: '/assets/sfx/arrow_shot.wav', kind: 'audio', stage: '正在校验客户端资源完整性…' },
  ];
}

function preloadSingle(task: PreloadTask): Promise<void> {
  if (task.kind === 'image') {
    return new Promise((resolve) => {
      const img = new Image();
      const done = () => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {}).finally(resolve);
        } else {
          resolve();
        }
      };
      img.onload = done;
      img.onerror = () => resolve();
      img.src = task.url;
    });
  }
  return fetch(task.url, { cache: 'force-cache' })
    .then((res) => (res.ok ? res.arrayBuffer() : undefined))
    .then(() => undefined)
    .catch(() => undefined);
}

function hasWarmCache(): boolean {
  try {
    return window.localStorage.getItem(PRELOAD_CACHE_KEY) === '1';
  } catch {
    return false;
  }
}

export function FirstVisitPreloader() {
  const [visible, setVisible] = useState<boolean>(() => !hasWarmCache());
  const [fading, setFading] = useState(false);
  const [progress, setProgress] = useState(6);
  const [stageText, setStageText] = useState('正在连接星穹弈境资源节点…');
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * GAME_TIPS.length));

  useEffect(() => {
    if (!visible) return;

    let cancelled = false;
    const startedAt = Date.now();
    const tasks = buildPreloadTasks();
    let completed = 0;

    const tipTimer = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % GAME_TIPS.length);
    }, 2400);

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      window.clearInterval(tipTimer);
      setProgress(100);
      setStageText('星穹资源加载就绪，欢迎踏入弈境！');
      try {
        window.localStorage.setItem(PRELOAD_CACHE_KEY, '1');
      } catch {
        // ignore storage quota errors
      }
      const elapsed = Date.now() - startedAt;
      const minHoldMs = Math.max(0, 950 - elapsed);
      window.setTimeout(() => {
        setFading(true);
        window.setTimeout(() => setVisible(false), 420);
      }, minHoldMs + 180);
    };

    // Hard safety cap so slow networks never trap the player, while giving panorama bg time to decode
    const safetyTimer = window.setTimeout(finish, 10000);

    Promise.all(
      tasks.map((t) =>
        preloadSingle(t).then(() => {
          if (cancelled) return;
          completed += 1;
          const pct = Math.min(98, Math.round(8 + (completed / tasks.length) * 90));
          setProgress(pct);
          setStageText(t.stage);
        }),
      ),
    ).finally(() => {
      window.clearTimeout(safetyTimer);
      finish();
    });

    return () => {
      cancelled = true;
      window.clearInterval(tipTimer);
      window.clearTimeout(safetyTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div className={`fvp-overlay ${fading ? 'is-fading' : ''}`} role="status" aria-live="polite">
      <div className="fvp-bg" />
      <div className="fvp-vignette" />

      <div className="fvp-center">
        <div className="fvp-crest-wrap">
          <div className="fvp-ring fvp-ring-outer" />
          <div className="fvp-ring fvp-ring-inner" />
          <div className="fvp-crest-core">
            <GoldenSpatulaLogoSvg size={54} />
          </div>
        </div>

        <h1 className="fvp-title">金卜卜 · 星穹弈境</h1>
        <div className="fvp-subtitle">STARLIGHT CONVERGENCE · 3D 策略自走棋</div>

        <div className="fvp-progress-card">
          <div className="fvp-progress-meta">
            <span className="fvp-stage">{stageText}</span>
            <strong className="fvp-pct">{progress}%</strong>
          </div>
          <div className="fvp-bar-track">
            <div className="fvp-bar-fill" style={{ width: `${progress}%` }}>
              <span className="fvp-bar-sheen" />
            </div>
          </div>
          <p className="fvp-tip">{GAME_TIPS[tipIndex]}</p>
        </div>
      </div>
    </div>
  );
}
