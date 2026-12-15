import { useEffect, useState } from 'react';
import { GameIcon } from './GameVectorIcons';

export interface NewsArticleDto {
  id: string;
  title: string;
  category: '公告' | '版本' | '活动' | '攻略';
  summary: string;
  content: string;
  coverUrl: string;
  pinned: boolean;
  authorName: string;
  publishedAt: string;
}

interface NewsCenterModalProps {
  open: boolean;
  onClose: () => void;
}

const CAT_COLORS: Record<string, string> = {
  公告: '#fbbf24',
  版本: '#38bdf8',
  活动: '#f472b6',
  攻略: '#4ade80',
};

export function NewsCenterModal({ open, onClose }: NewsCenterModalProps) {
  const [articles, setArticles] = useState<NewsArticleDto[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [catFilter, setCatFilter] = useState<string>('全部');

  useEffect(() => {
    if (!open) return;
    void fetch('/api/news')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { articles?: NewsArticleDto[] } | null) => {
        const list = d?.articles ?? [];
        setArticles(list);
        if (list.length > 0) setSelectedId((prev) => (list.some((a) => a.id === prev) ? prev : list[0].id));
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const filtered = articles.filter((a) => catFilter === '全部' || a.category === catFilter);
  const current = filtered.find((a) => a.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div
      className="sv-backdrop"
      style={{ zIndex: 1250 }}
      onClick={onClose}
      role="dialog"
      aria-label="星穹新闻资讯中心"
    >
      <div
        className="sv-modal is-news-center"
        style={{ width: 'min(1080px, 95vw)', height: 'min(720px, 88vh)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sv-header">
          <div className="sv-title-group">
            <h2 className="gv-heading"><GameIcon name="sparkles" size={18} color="#fde047" /> 星穹新闻资讯中心</h2>
            <div className="sv-filter-bar" style={{ marginBottom: 0 }}>
              {['全部', '公告', '版本', '活动', '攻略'].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={catFilter === c ? 'active' : ''}
                  onClick={() => setCatFilter(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="sv-close-btn" onClick={onClose}>
            ✕
          </button>
        </header>

        <div
          className="sv-body"
          style={{
            display: 'grid',
            gridTemplateColumns: '330px 1fr',
            gap: 16,
            overflow: 'hidden',
            padding: '16px 20px',
          }}
        >
          {/* Left Article List */}
          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
            {filtered.map((a) => {
              const active = current?.id === a.id;
              const col = CAT_COLORS[a.category] ?? '#38bdf8';
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  style={{
                    textAlign: 'left',
                    padding: 10,
                    borderRadius: 12,
                    border: `1px solid ${active ? '#ffd866' : 'rgba(148,163,184,0.22)'}`,
                    background: active ? 'rgba(250,204,21,0.12)' : 'rgba(14,24,46,0.78)',
                    color: '#eef6ff',
                    cursor: 'pointer',
                    display: 'flex',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <img
                    src={a.coverUrl || '/assets/images/official-hero.jpg'}
                    alt={a.title}
                    style={{ width: 68, height: 52, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontSize: 10, fontWeight: 800, color: col }}>[{a.category}]</span>
                      {a.pinned && <span style={{ fontSize: 10, color: '#fde047' }}>📌置顶</span>}
                      <span style={{ fontSize: 10, color: '#94a3b8', marginLeft: 'auto' }}>
                        {a.publishedAt.slice(0, 10)}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {a.title}
                    </div>
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', padding: 24 }}>
                暂无该分类下的资讯文章
              </div>
            )}
          </div>

          {/* Right Rich Article Reader */}
          <div style={{ overflowY: 'auto', paddingRight: 6 }}>
            {current ? (
              <article style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ position: 'relative', height: 210, borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(250,204,21,0.32)' }}>
                  <img
                    src={current.coverUrl || '/assets/images/official-hero.jpg'}
                    alt={current.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(180deg, transparent 35%, rgba(6,12,26,0.94) 100%)',
                    }}
                  />
                  <div style={{ position: 'absolute', left: 16, right: 16, bottom: 14 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '2px 9px',
                        borderRadius: 999,
                        background: CAT_COLORS[current.category] ?? '#38bdf8',
                        color: '#0f172a',
                      }}
                    >
                      {current.category}
                    </span>
                    <h3 style={{ margin: '8px 0 4px', fontSize: 20, color: '#fff' }}>{current.title}</h3>
                    <div style={{ fontSize: 12, color: '#93c5fd' }}>
                      发布者：{current.authorName} · {current.publishedAt.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 14,
                    lineHeight: 1.8,
                    color: '#dbeafe',
                    whiteSpace: 'pre-wrap',
                    padding: '4px 6px',
                  }}
                >
                  {current.content}
                </div>
              </article>
            ) : (
              <div style={{ color: '#94a3b8', textAlign: 'center', padding: 48 }}>请选择左侧文章阅读</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
