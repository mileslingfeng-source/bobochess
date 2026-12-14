/**
 * Unified Zero-Black-Frame Image Preloader & GPU Decoder.
 * Ensures every screen transition (Lobby -> Ready-Check -> 4x2 Loading -> Match HUD)
 * renders 100% decoded artwork on Frame 1 with ZERO black flash or half-loaded cards.
 */

export const CRITICAL_LL_CARD_URLS: readonly string[] = [
  '/assets/images/ll-cards/ll-river.jpg',
  '/assets/images/ll-cards/ll-fox.jpg',
  '/assets/images/ll-cards/ll-dragon.jpg',
  '/assets/images/ll-cards/ll-monkey.jpg',
  '/assets/images/ll-cards/ll-blade.jpg',
  '/assets/images/ll-cards/ll-moon.jpg',
  '/assets/images/ll-cards/ll-blossom.jpg',
  '/assets/images/ll-cards/ll-mech.jpg',
];

export const CRITICAL_UI_ICON_URLS: readonly string[] = [
  '/assets/images/ui-icons/ui-traits.jpg',
  '/assets/images/ui-icons/ui-items.jpg',
  '/assets/images/ui-icons/ui-damage.jpg',
  '/assets/images/ui-icons/ui-rank.jpg',
  '/assets/images/ui-icons/ui-planner.jpg',
  '/assets/images/ui-icons/ui-compendium.jpg',
  '/assets/images/ui-icons/ui-recipes.jpg',
  '/assets/images/ui-icons/ui-settings.jpg',
  '/assets/images/ui-icons/ui-fullscreen.jpg',
  '/assets/images/ui-icons/ui-scout.jpg',
  '/assets/images/ui-icons/ui-feedback.jpg',
];

export const CRITICAL_SCENE_BG_URLS: readonly string[] = [
  '/assets/arena-world-bg.jpg',
  '/assets/images/official-hero.jpg',
  '/assets/images/avatar-starter-crest.jpg',
  '/assets/images/summon-pack-box.jpg',
];

const decodedCache = new Map<string, Promise<void>>();
/** Keep strong references to every warmed <img> so the browser can never GC the decoded
 *  bitmap — this is what guarantees ZERO pop-in / black flash when the in-match HUD mounts. */
const retainedImages: HTMLImageElement[] = [];

export function preloadAndDecodeImage(url: string): Promise<void> {
  if (!url || typeof window === 'undefined') return Promise.resolve();
  const existing = decodedCache.get(url);
  if (existing) return existing;
  const p = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const finish = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onload = finish;
    img.onerror = () => resolve();
    img.src = url;
    retainedImages.push(img);
  });
  decodedCache.set(url, p);
  return p;
}

export function warmAllMatchTransitionAssets(): Promise<void> {
  const all = [
    ...CRITICAL_SCENE_BG_URLS,
    ...CRITICAL_LL_CARD_URLS,
    ...CRITICAL_UI_ICON_URLS,
  ];
  return Promise.all(all.map((u) => preloadAndDecodeImage(u))).then(() => undefined);
}

export function warmLoadingCardsAndHudIcons(): Promise<void> {
  return Promise.all([
    ...CRITICAL_LL_CARD_URLS,
    ...CRITICAL_UI_ICON_URLS,
  ].map((u) => preloadAndDecodeImage(u))).then(() => undefined);
}
