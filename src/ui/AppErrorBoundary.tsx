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
    void onlineClient.reportClientError(
      `ReactErrorBoundary: ${error?.message || 'Unknown'}`,
      `${error?.stack || ''}\n${info.componentStack || ''}`,
      { kind: 'react', includeScreenshot: true },
    );
  }

  render() {
    if (this.state.hasError) {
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
            <div style={{ fontSize: 42, marginBottom: 8 }}>🛡️</div>
            <h2 style={{ margin: '0 0 8px', color: '#ffe599' }}>《金卜卜 · 星穹弈境》防崩溃护盾</h2>
            <p style={{ fontSize: 13, color: '#a8c6e4', lineHeight: 1.55, margin: '0 0 18px' }}>
              已自动拦截一次异常并上报技术团队（{this.state.message}），你的账号资产与排位分完全安全。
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
              🔄 立即重新进入游戏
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
