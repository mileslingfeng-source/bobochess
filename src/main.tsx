/// <reference types="vite/client" />
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { AppErrorBoundary, NetworkAndTelemetryGuard } from './ui/AppErrorBoundary';
import { FirstVisitPreloader } from './ui/FirstVisitPreloader';

const App = lazy(() => import('./App'));
const AdminApp = lazy(() => import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })));
const OfficialSiteApp = lazy(() => import('./official/OfficialSiteApp').then((m) => ({ default: m.OfficialSiteApp })));

const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
const isOfficialRoute = pathname === '/official' || pathname.startsWith('/official/');

if (!isAdminRoute && !isOfficialRoute) {
  void import('./styles.css');
}

// Auto-recover seamlessly when a stale cached index.html requests a hashed CSS/JS chunk from a previous deploy!
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const lastReload = Number(window.sessionStorage.getItem('bobochess_chunk_reload_at') || '0');
      if (Date.now() - lastReload > 15_000) {
        window.sessionStorage.setItem('bobochess_chunk_reload_at', String(Date.now()));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

// Register Production PWA Service Worker for fast repeat loads & immutable 3D model caching
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

function BootFallback() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        padding: '16px',
        background:
          'radial-gradient(circle at 50% 25%, rgba(28, 62, 118, 0.92), rgba(7, 13, 28, 0.99) 72%)',
        color: '#f8e4ad',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        overflow: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      <style>{`
        @keyframes bootSpin { to { transform: rotate(360deg); } }
        @keyframes bootSpinRev { to { transform: rotate(-360deg); } }
        @keyframes bootBarSlide {
          0% { width: 12%; }
          45% { width: 68%; }
          85% { width: 88%; }
          100% { width: 96%; }
        }
        @keyframes bootShimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
      <div
        style={{
          position: 'relative',
          width: 82,
          height: 82,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid rgba(250, 204, 21, 0.22)',
            borderTopColor: '#facc15',
            borderRightColor: '#38bdf8',
            animation: 'bootSpin 1.35s linear infinite',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 10,
            borderRadius: '50%',
            border: '2px solid rgba(56, 189, 248, 0.2)',
            borderBottomColor: '#7dd3fc',
            animation: 'bootSpinRev 1.9s linear infinite',
          }}
        />
        <span style={{ fontSize: 30, filter: 'drop-shadow(0 0 12px rgba(250,204,21,0.75))' }}>✦</span>
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: 2, color: '#ffe599' }}>
          金卜卜 · 星穹弈境
        </div>
        <div style={{ fontSize: 12.5, color: 'rgba(196, 218, 244, 0.85)', marginTop: 4 }}>
          {isAdminRoute ? '正在载入星穹运营管理后台…' : '正在连接星穹弈境引擎与资源节点…'}
        </div>
      </div>
      <div
        style={{
          width: 'min(320px, 64%)',
          height: 8,
          borderRadius: 999,
          background: 'rgba(15, 23, 42, 0.9)',
          border: '1px solid rgba(212, 175, 95, 0.45)',
          overflow: 'hidden',
          boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.65)',
        }}
      >
        <div
          style={{
            height: '100%',
            borderRadius: 999,
            background:
              'linear-gradient(90deg, #38bdf8 0%, #facc15 50%, #38bdf8 100%)',
            backgroundSize: '200% 100%',
            animation: 'bootBarSlide 2.6s ease-out forwards, bootShimmer 1.6s linear infinite',
          }}
        />
      </div>
      <div style={{ fontSize: 11.5, color: 'rgba(148, 178, 212, 0.78)', textAlign: 'center' }}>
        💡 保持 50 金币吃满每回合 5 金币利息，连胜或连败同样享有额外经济加成
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <NetworkAndTelemetryGuard />
      {!isAdminRoute && !isOfficialRoute && <FirstVisitPreloader />}
      <Suspense fallback={<BootFallback />}>
        {isAdminRoute ? <AdminApp /> : isOfficialRoute ? <OfficialSiteApp /> : <App />}
      </Suspense>
    </AppErrorBoundary>
  </React.StrictMode>,
);
