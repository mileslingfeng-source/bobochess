import React, { useEffect, useState } from 'react';
import { onlineClient } from '../services/onlineClient';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  BoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error?.message || '页面渲染遇到异常' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const msg = error?.message || 'Unknown';
    // Stale chunk preload error after a fresh deploy -> auto-reload once instead of crashing!
    if (/Unable to preload CSS|Importing a module script failed|Failed to fetch dynamically imported module/i.test(msg)) {
      try {
        const lastReload = Number(window.sessionStorage.getItem('bobochess_chunk_reload_at') || '0');
        if (Date.now() - lastReload > 15_000) {
          window.sessionStorage.setItem('bobochess_chunk_reload_at', String(Date.now()));
          window.location.reload();
          return;
        }
      } catch {
        // fall through
      }
    }
    // Do not spam crash telemetry for unsupported WebGL environments (headless crawlers / disabled GPU)
    if (/WebGL not supported/i.test(msg)) {
      return;
    }
    void onlineClient.reportClientError(
      `ReactErrorBoundary: ${msg}`,
      `${error?.stack || ''}\n${info.componentStack || ''}`,
      { kind: 'react', includeScreenshot: true },
    );
  }

  render() {
    if (this.state.hasError) {
      const isWebglUnsupported = /WebGL not supported/i.test(this.state.message);
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'radial-gradient(circle at top, #12284d, #060d1c)',
            color: '#eef6ff',
            padding: 24,
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: 460,
              padding: 28,
              borderRadius: 18,
              background: 'rgba(10, 22, 44, 0.94)',
              border: '1.5px solid rgba(255, 214, 102, 0.6)',
              textAlign: 'center',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              <svg viewBox="0 0 48 48" width="44" height="44" fill="none" aria-hidden="true">
                <path d="M24 4L40 10v13c0 10.6-6.8 18.4-16 21-9.2-2.6-16-10.4-16-21V10L24 4z" fill="rgba(255,214,102,0.16)" stroke="#ffd666" strokeWidth="2.4" />
                <path d="M18 24l4.5 4.5L31 19" stroke="#fde68a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h2 style={{ margin: '0 0 8px', color: '#ffe599' }}>
              {isWebglUnsupported ? '需要开启 3D 硬件加速（WebGL）' : '《金卜卜 · 星穹弈境》防崩溃护盾'}
            </h2>
            <p style={{ fontSize: 13, color: '#a8c6e4', lineHeight: 1.55, margin: '0 0 18px' }}>
              {isWebglUnsupported
                ? '当前浏览器环境未启用 WebGL 3D 渲染支持。请使用 Safari / Chrome / Edge 等现代浏览器打开，或在浏览器设置中开启「硬件加速」后刷新即可畅玩。'
                : `已自动拦截一次异常并上报技术团队（${this.state.message}），你的账号资产与排位分完全安全。`}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '10px 24px',
                borderRadius: 999,
                border: '1px solid #fff0b3',
                background: 'linear-gradient(135deg, #ffd866, #d4891a)',
                color: '#1b1000',
                fontWeight: 900,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              立即重新进入游戏
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Global Network Offline / Reconnect Banner + Uncaught Error Telemetry Hook
 */
export function NetworkAndTelemetryGuard() {
  const [offline, setOffline] = useState(
    () => typeof navigator !== 'undefined' && !navigator.onLine,
  );
  const [reconnectedToast, setReconnectedToast] = useState(false);

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => {
      setOffline(false);
      setReconnectedToast(true);
      void onlineClient.syncSession();
      window.setTimeout(() => setReconnectedToast(false), 3200);
    };
    const onWinError = (ev: ErrorEvent) => {
      if (!ev.message || ev.message.includes('ResizeObserver')) return;
      void onlineClient.reportClientError(ev.message, ev.error?.stack, {
        kind: 'error',
        includeScreenshot: true,
      });
    };
    const onUnhandled = (ev: PromiseRejectionEvent) => {
      const reason = ev.reason;
      const msg = reason instanceof Error ? reason.message : String(reason || 'Unhandled rejection');
      if (msg.includes('AbortError')) return;
      void onlineClient.reportClientError(
        `UnhandledPromise: ${msg}`,
        reason instanceof Error ? reason.stack : undefined,
        { kind: 'rejection', includeScreenshot: true },
      );
    };
    const onWebGlLost = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (target && target.tagName === 'CANVAS') {
        void onlineClient.reportClientError('WebGLContextLost: 3D 渲染上下文丢失', undefined, {
          kind: 'webgl',
          includeScreenshot: false,
        });
      }
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener('error', onWinError);
    window.addEventListener('unhandledrejection', onUnhandled);
    document.addEventListener('webglcontextlost', onWebGlLost, true);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('error', onWinError);
      window.removeEventListener('unhandledrejection', onUnhandled);
      document.removeEventListener('webglcontextlost', onWebGlLost, true);
    };
  }, []);

  if (!offline && !reconnectedToast) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 10,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9999,
        padding: '6px 16px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 800,
        color: '#fff',
        background: offline ? 'rgba(195, 38, 56, 0.94)' : 'rgba(24, 152, 92, 0.94)',
        border: offline ? '1px solid #ff99a4' : '1px solid #88ffd0',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
      }}
    >
      {offline ? '📡 网络已断开，正在等待自动重连…' : '✅ 网络已恢复连接，会话同步成功！'}
    </div>
  );
}
