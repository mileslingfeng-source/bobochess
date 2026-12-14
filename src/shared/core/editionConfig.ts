/**
 * BoboChess Open-Core Edition Feature Gate.
 *
 * - `community` (AGPL-3.0 Open-Source Engine): Full 3D 60 FPS combat engine,
 *   deterministic multiplayer sync, Bot AI, carousel draft, and base Starlight arena.
 * - `pro` (Official Commercial Server — https://bobochess.top): Unlocks 12 handcrafted
 *   3D arena themes, premium cosmetics/battle pass, payment gateways, and LiveOps BI.
 */

export type BoboEdition = 'community' | 'pro';

function resolveEdition(): BoboEdition {
  try {
    // Vite client env or Node server env
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    const raw =
      metaEnv?.VITE_BOBOCHESS_EDITION ??
      (typeof process !== 'undefined' ? process.env?.BOBOCHESS_EDITION : undefined);
    if (raw === 'community') return 'community';
  } catch {
    // ignore
  }
  return 'pro';
}

export const BOBOCHESS_EDITION: BoboEdition = resolveEdition();

export const EDITION_FEATURES = {
  edition: BOBOCHESS_EDITION,
  isPro: BOBOCHESS_EDITION === 'pro',
  /** Premium 11 additional handcrafted 3D arena scenes (Starlight Sanctuary is always included) */
  premiumArenasEnabled: BOBOCHESS_EDITION === 'pro',
  /** Commercial billing & recharge gateways */
  commercialBillingEnabled: BOBOCHESS_EDITION === 'pro',
  /** Full LiveOps BI & enterprise admin console */
  enterpriseBiAdminEnabled: BOBOCHESS_EDITION === 'pro',
} as const;
