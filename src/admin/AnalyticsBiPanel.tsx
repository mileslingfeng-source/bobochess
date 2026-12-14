import React, { useMemo, useState } from 'react';
import { adminApi, type AdminAnalyticsSummary } from './adminApi';

type BiSubTab = 'heroes' | 'traits' | 'items' | 'augments' | 'matches';
type HeroSortKey = 'avgPlacement' | 'winRatePct' | 'avgCombatPower' | 'avgDamageDealt' | 'picks';

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

function renderBalancePill(status: 'overpowered' | 'balanced' | 'underpowered') {
  if (status === 'overpowered') {
    return <span className="adm-pill role-admin">🔴 数值超模</span>;
  }
  if (status === 'underpowered') {
    return <span className="adm-pill status-muted">🟡 强度偏弱</span>;
  }
  return <span className="adm-pill status-active">🟢 健康平衡</span>;
}

export function AnalyticsBiPanel({
  data,
  costFilter,
  onChangeCostFilter,
  onRefresh,
  onToast,
}: {
  data: AdminAnalyticsSummary | null;
  costFilter: number;
  onChangeCostFilter: (cost: number) => void;
  onRefresh: () => void;
  onToast: (kind: 'ok' | 'err', text: string) => void;
}) {
  const [subTab, setSubTab] = useState<BiSubTab>('heroes');
  const [heroSort, setHeroSort] = useState<HeroSortKey>('avgPlacement');
  const [exporting, setExporting] = useState(false);

  const sortedHeroes = useMemo(() => {
    if (!data) return [];
    const list = [...data.heroes];
    list.sort((a, b) => {
      if (heroSort === 'avgPlacement') return a.avgPlacement - b.avgPlacement;
      return b[heroSort] - a[heroSort];
    });
    return list;
  }, [data, heroSort]);

  if (!data) {
    return <div className="adm-content"><div className="adm-panel">正在聚合全服大数据指标…</div></div>;
  }

  const maxBucket = Math.max(1, ...data.durationBuckets.map((b) => b.count));

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const payload = await adminApi.exportAnalyticsRaw(500);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jinbubu_match_telemetry_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('ok', `已导出 ${payload.matches.length} 局完整原始遥测数据集（JSON）`);
    } catch (err) {
      onToast('err', (err as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const handleExportHeroesCsv = () => {
    const header = ['英雄ID', '英雄名', '费用', '出场次数', '出场率%', '场均名次', '吃鸡率%', '前四率%', '三星率%', '场均战力', '场均伤害', '场均承伤', '场均治疗', '平衡诊断', '调优建议'];
    const rows = sortedHeroes.map((h) => [
      h.configId,
      h.name,
      h.cost,
      h.picks,
      h.pickRatePct,
      h.avgPlacement,
      h.winRatePct,
      h.top4RatePct,
      h.threeStarRatePct,
      h.avgCombatPower,
      h.avgDamageDealt,
      h.avgDamageTaken,
      h.avgHealingDone,
      h.balanceStatus,
      h.recommendation,
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jinbubu_hero_balance_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('ok', `已导出 ${sortedHeroes.length} 位英雄大数据平衡表（CSV）`);
  };

  return (
    <div className="adm-content">
      {/* Top Big-Data Warehouse KPIs */}
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card">
          <span>采样对局总数</span>
          <strong>{data.kpis.totalMatches}</strong>
          <em>覆盖 {data.kpis.totalCompositions} 套玩家阵容</em>
        </div>
        <div className="adm-kpi-card">
          <span>场均对局时长</span>
          <strong>{formatDuration(data.kpis.avgDurationSec)}</strong>
          <em>中位时长 {formatDuration(data.kpis.medianDurationSec)} · 均 {data.kpis.avgRounds} 回合</em>
        </div>
        <div className="adm-kpi-card">
          <span>累计英雄样本 / 伤害</span>
          <strong>{data.kpis.totalHeroSamples.toLocaleString()}</strong>
          <em>总采样伤害 {(data.kpis.totalDamageRecorded / 10000).toFixed(1)} 万 · 均战力 {data.kpis.avgBoardPower}</em>
        </div>
        <div className="adm-kpi-card">
          <span>自动平衡失衡预警</span>
          <strong style={{ color: data.kpis.imbalanceAlerts > 0 ? '#ff8b9e' : '#52f0a8' }}>
            {data.kpis.imbalanceAlerts}
          </strong>
          <em>基于场均名次 & 前四率实时计算</em>
        </div>
      </div>

      {/* Balance Recommendation Radar + Match Duration Histogram */}
      <div className="adm-two-col" style={{ marginTop: 16 }}>
        <section className="adm-panel">
          <div className="adm-panel-title">🎯 数据驱动 · 智能平衡性调优建议雷达</div>
          {data.balanceInsights.length === 0 ? (
            <div className="adm-muted" style={{ padding: 12 }}>✅ 当前所有英雄与羁绊均处于健康平衡区间！</div>
          ) : (
            <div className="adm-mini-list" style={{ marginTop: 10 }}>
              {data.balanceInsights.map((ins, idx) => (
                <div key={idx} className="adm-mini-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                    <span className={`adm-pill ${ins.severity === 'nerf' ? 'role-admin' : 'status-muted'}`}>
                      {ins.severity === 'nerf' ? '🔻 建议削弱' : '🔺 建议加强'}
                    </span>
                    <strong style={{ color: '#fff3c6' }}>{ins.targetName}</strong>
                    <span className="adm-muted" style={{ marginLeft: 'auto', fontSize: 11 }}>{ins.metricSummary}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#9fc8ee' }}>数据依据与建议：{ins.advice}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-title">⏱️ 单局时长分布（节奏健康度分析）</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {data.durationBuckets.map((b) => (
              <div key={b.label} style={{ display: 'grid', gridTemplateColumns: '84px 1fr 48px', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, color: '#bcd6f0' }}>{b.label}</span>
                <div style={{ height: 10, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.round((b.count / maxBucket) * 100)}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: 'linear-gradient(90deg, #4ce6ff, #ffd866)',
                    }}
                  />
                </div>
                <strong style={{ fontSize: 12, textAlign: 'right', color: '#ffe89e' }}>{b.count} 局</strong>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
            <button className="adm-btn-secondary" onClick={onRefresh}>🔄 刷新统计</button>
            <button className="adm-btn-secondary" onClick={handleExportHeroesCsv}>📊 导出英雄平衡 CSV</button>
            <button className="adm-btn-primary" disabled={exporting} onClick={() => void handleExportJson()}>
              {exporting ? '导出中…' : '💾 导出原始大数据集 (JSON)'}
            </button>
          </div>
        </section>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="adm-panel" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(
              [
                ['heroes', `🦸 英雄战力与伤害 (${data.heroes.length})`],
                ['traits', `✨ 羁绊数据 (${data.traits.length})`],
                ['items', `🛡️ 装备数据 (${data.items.length})`],
                ['augments', `⚡ 海克斯数据 (${data.augments.length})`],
                ['matches', `📜 单局原始明细 (${data.recentMatches.length})`],
              ] as Array<[BiSubTab, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                className={subTab === k ? 'adm-btn-primary' : 'adm-btn-secondary'}
                onClick={() => setSubTab(k)}
              >
                {lbl}
              </button>
            ))}
          </div>

          {subTab === 'heroes' && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                value={costFilter}
                onChange={(e) => onChangeCostFilter(Number(e.target.value))}
                style={{ background: '#091529', color: '#e6f2ff', border: '1px solid rgba(114,174,236,0.35)', borderRadius: 8, padding: '6px 10px', fontSize: 12 }}
              >
                <option value={0}>全部费用 (1~5费)</option>
                {[1, 2, 3, 4, 5].map((c) => (
                  <option key={c} value={c}>{c} 费英雄</option>
                ))}
              </select>
              <select
                value={heroSort}
                onChange={(e) => setHeroSort(e.target.value as HeroSortKey)}
                style={{ background: '#091529', color: '#e6f2ff', border: '1px solid rgba(114,174,236,0.35)', borderRadius: 8, padding: '6px 10px', fontSize: 12 }}
              >
                <option value="avgPlacement">按场均名次排序（越低越强）</option>
                <option value="winRatePct">按吃鸡率排序</option>
                <option value="avgCombatPower">按场均战力排序</option>
                <option value="avgDamageDealt">按场均伤害排序</option>
                <option value="picks">按出场次数排序</option>
              </select>
            </div>
          )}
        </div>

        {/* SUB-TAB 1: HEROES */}
        {subTab === 'heroes' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>英雄</th>
                  <th>出场 / 占比</th>
                  <th>场均名次</th>
                  <th>吃鸡率 / 前四率</th>
                  <th>三星率</th>
                  <th>场均战力</th>
                  <th>场均输出 / 承伤 / 治疗</th>
                  <th>热门神装</th>
                  <th>平衡诊断</th>
                </tr>
              </thead>
              <tbody>
                {sortedHeroes.map((h) => (
                  <tr key={h.configId}>
                    <td>
                      <strong>{h.name}</strong> <span className="adm-muted">({h.cost}费)</span>
                    </td>
                    <td>{h.picks} ({h.pickRatePct}%)</td>
                    <td style={{ fontWeight: 800, color: h.avgPlacement <= 3.5 ? '#52f0a8' : h.avgPlacement >= 5.2 ? '#ff8b9e' : '#ffe89e' }}>
                      #{h.avgPlacement}
                    </td>
                    <td>{h.winRatePct}% / <b>{h.top4RatePct}%</b></td>
                    <td>{h.threeStarRatePct}%</td>
                    <td style={{ color: '#7fe8ff', fontWeight: 800 }}>{h.avgCombatPower}</td>
                    <td>
                      <span style={{ color: '#ffb870' }}>{h.avgDamageDealt}</span> /{' '}
                      <span style={{ color: '#9bc4e8' }}>{h.avgDamageTaken}</span> /{' '}
                      <span style={{ color: '#63f5b2' }}>{h.avgHealingDone}</span>
                    </td>
                    <td className="adm-muted">{h.topItems.join(' · ') || '-'}</td>
                    <td>{renderBalancePill(h.balanceStatus)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SUB-TAB 2: TRAITS */}
        {subTab === 'traits' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>羁绊名称</th>
                  <th>激活次数 / 占比</th>
                  <th>场均名次</th>
                  <th>吃鸡率 / 前四率</th>
                  <th>高阶(金/彩)吃鸡率</th>
                  <th>均上场数</th>
                  <th>平衡诊断</th>
                  <th>平衡建议</th>
                </tr>
              </thead>
              <tbody>
                {data.traits.map((t) => (
                  <tr key={t.traitId}>
                    <td><strong>{t.name}</strong></td>
                    <td>{t.activations} ({t.playRatePct}%)</td>
                    <td style={{ fontWeight: 800, color: t.avgPlacement <= 3.5 ? '#52f0a8' : '#ffe89e' }}>#{t.avgPlacement}</td>
                    <td>{t.winRatePct}% / <b>{t.top4RatePct}%</b></td>
                    <td style={{ color: '#ffd866', fontWeight: 700 }}>{t.highTierWinRatePct}%</td>
                    <td>{t.avgUnitCount}</td>
                    <td>{renderBalancePill(t.balanceStatus)}</td>
                    <td className="adm-muted">{t.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SUB-TAB 3: ITEMS */}
        {subTab === 'items' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>装备名称</th>
                  <th>分类</th>
                  <th>穿戴次数</th>
                  <th>场均名次</th>
                  <th>吃鸡率 / 前四率</th>
                  <th>最适配英雄</th>
                  <th>平衡诊断</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((it) => (
                  <tr key={it.itemId}>
                    <td><strong>{it.name}</strong></td>
                    <td className="adm-muted">{it.category}</td>
                    <td>{it.equips}</td>
                    <td style={{ fontWeight: 800 }}>#{it.avgPlacement}</td>
                    <td>{it.winRatePct}% / <b>{it.top4RatePct}%</b></td>
                    <td>{it.topHeroName}</td>
                    <td>{renderBalancePill(it.balanceStatus)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SUB-TAB 4: AUGMENTS */}
        {subTab === 'augments' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>海克斯强化</th>
                  <th>阶位</th>
                  <th>选取次数</th>
                  <th>场均名次</th>
                  <th>吃鸡率</th>
                  <th>前四率</th>
                </tr>
              </thead>
              <tbody>
                {data.augments.map((a) => (
                  <tr key={a.augmentId}>
                    <td><strong>{a.name}</strong></td>
                    <td className="adm-muted">{a.tier}</td>
                    <td>{a.picks}</td>
                    <td style={{ fontWeight: 800 }}>#{a.avgPlacement}</td>
                    <td>{a.winRatePct}%</td>
                    <td><b>{a.top4RatePct}%</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SUB-TAB 5: RAW MATCH TELEMETRY */}
        {subTab === 'matches' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>对局 ID</th>
                  <th>对局时长 / 结束阶段</th>
                  <th>吃鸡玩家</th>
                  <th>吃鸡战力</th>
                  <th>吃鸡羁绊</th>
                  <th>吃鸡核心阵容</th>
                </tr>
              </thead>
              <tbody>
                {data.recentMatches.map((m) => (
                  <tr key={m.matchId}>
                    <td><code>{m.matchId}</code></td>
                    <td>{formatDuration(m.durationSec)} · <b>{m.finalStage}</b> ({m.totalRounds}回合)</td>
                    <td><strong>{m.winnerName}</strong></td>
                    <td style={{ color: '#7fe8ff', fontWeight: 800 }}>{m.winnerPower}</td>
                    <td className="adm-muted">{m.winnerTraits.join(' · ') || '-'}</td>
                    <td className="adm-muted">{m.winnerUnits.join(' · ') || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
