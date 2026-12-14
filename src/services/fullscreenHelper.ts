/**
 * Cross-platform Mobile & Desktop Fullscreen + Landscape Orientation Manager.
 * - Android Chrome / Edge / Desktop: uses Fullscreen API + Screen Orientation Lock ('landscape')
 * - iOS Safari (where Apple blocks non-video Fullscreen API): detects standalone PWA mode vs browser tab,
 *   triggers smooth viewport collapse, and surfaces a 2-step "Add to Home Screen" true-fullscreen guide!
 */

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    msFullscreenElement?: Element | null;
  };
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(
    nav.standalone === true ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
      window.matchMedia?.('(display-mode: standalone)')?.matches,
  );
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iP(hone|ad|od)/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function supportsNativeFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
    msRequestFullscreen?: () => Promise<void> | void;
  };
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen);
}

export async function toggleGameFullscreen(): Promise<{
  active: boolean;
  needsIosGuide: boolean;
}> {
  if (typeof document === 'undefined') return { active: false, needsIosGuide: false };
  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void;
    msExitFullscreen?: () => Promise<void> | void;
  };
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
    msRequestFullscreen?: () => Promise<void> | void;
  };

  if (isFullscreenActive()) {
    try {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      else if (doc.msExitFullscreen) await doc.msExitFullscreen();
    } catch {
      // ignore
    }
    return { active: false, needsIosGuide: false };
  }

  // iOS Safari does not allow non-video Fullscreen API unless installed as Home Screen PWA
  if (isIosDevice() && !supportsNativeFullscreen()) {
    try {
      window.scrollTo(0, 1);
    } catch {
      // ignore
    }
    return { active: isStandalonePwa(), needsIosGuide: !isStandalonePwa() };
  }

  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    } else if (el.msRequestFullscreen) {
      await el.msRequestFullscreen();
    }
    // Attempt automatic landscape lock on supported mobile browsers (Android Chrome/Edge)
    try {
      const orient = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
      await orient?.lock?.('landscape');
    } catch {
      // orientation lock may be restricted on desktop or iOS
    }
    return { active: isFullscreenActive(), needsIosGuide: false };
  } catch {
    return { active: false, needsIosGuide: isIosDevice() && !isStandalonePwa() };
  }
}
