import React from 'react';
import { AUGMENT_DEFINITIONS, type AugmentId, type AugmentTier } from '../shared/data/augments';

interface AugmentEmblemSvgProps {
  augmentId: AugmentId;
  tier?: AugmentTier;
  size?: number;
}

const TIER_PALETTE: Record<
  AugmentTier,
  { outerA: string; outerB: string; coreBg: string; stroke: string; glyphA: string; glyphB: string; glow: string }
> = {
  silver: {
    outerA: '#e4eef8',
    outerB: '#6a84a2',
    coreBg: '#122238',
    stroke: '#b8d4f0',
    glyphA: '#ffffff',
    glyphB: '#89c4f4',
    glow: 'rgba(164, 214, 255, 0.45)',
  },
  gold: {
    outerA: '#fff0a8',
    outerB: '#c4831a',
    coreBg: '#241808',
    stroke: '#ffd666',
    glyphA: '#fff8d4',
    glyphB: '#f5b832',
    glow: 'rgba(255, 206, 86, 0.55)',
  },
  prismatic: {
    outerA: '#96f6ff',
    outerB: '#d86bff',
    coreBg: '#181034',
    stroke: '#e8b6ff',
    glyphA: '#ffffff',
    glyphB: '#7df4ff',
    glow: 'rgba(202, 130, 255, 0.68)',
  },
};

function renderAugmentGlyph(id: AugmentId, category: string, gId: string) {
  // Bespoke vector glyphs matching iconic TFT / 《金铲铲之战》 Hextech crests!
  if (id.includes('shield') || id.includes('first_aid') || id.includes('tiny_titans') || id.includes('metabolic')) {
    return (
      <g>
        <path d="M40 18 L58 26 V42 C58 53 49 61 40 65 C31 61 22 53 22 42 V26 Z" fill={`url(#${gId})`} opacity="0.92" />
        <path d="M40 27 V51 M31 39 H49" stroke="#0c1528" strokeWidth="4.2" strokeLinecap="round" />
      </g>
    );
  }
  if (id.includes('crown') || id.includes('recruit') || id.includes('march') || id.includes('level')) {
    return (
      <g>
        <path d="M20 52 L24 27 L34 38 L40 22 L46 38 L56 27 L60 52 Z" fill={`url(#${gId})`} />
        <rect x="22" y="54" width="36" height="5" rx="2.5" fill={`url(#${gId})`} />
        <circle cx="40" cy="18" r="3.2" fill="#ffffff" />
      </g>
    );
  }
  if (id.includes('anvil') || id.includes('radiant') || id.includes('treasure') || id.includes('pandora') || id.includes('grab') || id.includes('thieves')) {
    return (
      <g>
        {/* Ornn Anvil & Radiant Forge Star */}
        <path d="M22 40 H58 L54 48 H46 L50 57 H30 L34 48 H26 Z" fill={`url(#${gId})`} />
        <path d="M40 16 L44 27 L55 29 L44 33 L40 42 L36 33 L25 29 L36 27 Z" fill="#ffffff" opacity="0.95" />
      </g>
    );
  }
  if (id.includes('gold') || id.includes('rich') || id.includes('windfall') || id.includes('trade') || id.includes('ticket') || id.includes('shopping') || id.includes('hustler') || id.includes('egg')) {
    return (
      <g>
        <circle cx="40" cy="40" r="19" fill="none" stroke={`url(#${gId})`} strokeWidth="4" />
        <polygon points="40,24 51,40 40,56 29,40" fill={`url(#${gId})`} />
        <circle cx="40" cy="40" r="5" fill="#0d182d" />
      </g>
    );
  }
  if (id.includes('lotus') || id.includes('ascension') || id.includes('celestial')) {
    return (
      <g>
        {/* Radiant Lotus / Sunburst */}
        <path d="M40 16 L45 33 L62 38 L45 44 L40 62 L35 44 L18 38 L35 33 Z" fill={`url(#${gId})`} />
        <circle cx="40" cy="39" r="6" fill="#ffffff" />
      </g>
    );
  }
  if (category === 'combat') {
    return (
      <g>
        {/* Twin Crossed Hextech Blades */}
        <path d="M23 56 L55 22 L59 26 L27 60 Z" fill={`url(#${gId})`} />
        <path d="M57 56 L25 22 L21 26 L53 60 Z" fill={`url(#${gId})`} />
        <circle cx="40" cy="40" r="6.5" fill="#ffffff" />
      </g>
    );
  }
  return (
    <g>
      <polygon points="40,18 58,40 40,62 22,40" fill={`url(#${gId})`} />
      <polygon points="40,27 50,40 40,53 30,40" fill="#0d172b" />
    </g>
  );
}

/**
 * High-Craft Multi-Layered Hextech Augment Medallion Emblem (Silver / Gold / Prismatic)
 * Replaces flat emojis with genuine studio-grade hexagonal runic crests!
 */
export function AugmentEmblemSvg({ augmentId, tier, size = 68 }: AugmentEmblemSvgProps) {
  const def = AUGMENT_DEFINITIONS[augmentId];
  const resolvedTier: AugmentTier = tier ?? def?.tier ?? 'gold';
  const pal = TIER_PALETTE[resolvedTier];
  const uid = `aug_${augmentId}_${resolvedTier}_${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      className={`augment-emblem-svg tier-${resolvedTier}`}
      style={{ filter: `drop-shadow(0 0 10px ${pal.glow})` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}_frame`} x1="8" y1="6" x2="72" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.outerA} />
          {resolvedTier === 'prismatic' && <stop offset="50%" stopColor="#fff2b8" />}
          <stop offset="100%" stopColor={pal.outerB} />
        </linearGradient>
        <linearGradient id={`${uid}_glyph`} x1="20" y1="16" x2="60" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.glyphA} />
          <stop offset="100%" stopColor={pal.glyphB} />
        </linearGradient>
      </defs>

      {/* Outer Beveled Hextech Crest */}
      <polygon
        points="40,3 71,21 71,59 40,77 9,59 9,21"
        fill={pal.coreBg}
        stroke={`url(#${uid}_frame)`}
        strokeWidth="3.8"
      />
      {/* Inner Arcane Filigree Ring */}
      <polygon
        points="40,10 64,24 64,56 40,70 16,56 16,24"
        fill="none"
        stroke={pal.stroke}
        strokeOpacity="0.48"
        strokeWidth="1.4"
      />
      {/* 6 Corner Runic Studs */}
      {[
        [40, 6],
        [68, 22],
        [68, 58],
        [40, 74],
        [12, 58],
        [12, 22],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="2.2" fill={pal.outerA} />
      ))}

      {/* Bespoke Category/Augment Central Icon */}
      {renderAugmentGlyph(augmentId, def?.category ?? 'combat', `${uid}_glyph`)}
    </svg>
  );
}
