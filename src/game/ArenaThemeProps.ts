import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
} from '@babylonjs/core';
import type { ArenaThemeId } from './ArenaBuilder';

export interface ArenaThemePropsController {
  setTheme: (theme: ArenaThemeId) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

interface ThemeFrameSpec {
  daisColor: Color3;
  trimColor: Color3;
  trimEmissive: Color3;
  glowHex: string;
  moteHex: string;
  moteCount: number;
  moteDrift: 'rise' | 'fall' | 'float';
}

const MYTHIC_SPECS: Record<Exclude<ArenaThemeId, 'starlight'>, ThemeFrameSpec> = {
  volcano: {
    daisColor: new Color3(0.11, 0.05, 0.04),
    trimColor: new Color3(0.86, 0.44, 0.16),
    trimEmissive: new Color3(0.55, 0.18, 0.03),
    glowHex: '#ff6e1a',
    moteHex: '#ff9d3b',
    moteCount: 16,
    moteDrift: 'rise',
  },
  sakura: {
    daisColor: new Color3(0.16, 0.07, 0.11),
    trimColor: new Color3(0.92, 0.72, 0.36),
    trimEmissive: new Color3(0.32, 0.12, 0.18),
    glowHex: '#ff96cc',
    moteHex: '#ffb8de',
    moteCount: 18,
    moteDrift: 'fall',
  },
  cyber: {
    daisColor: new Color3(0.05, 0.07, 0.12),
    trimColor: new Color3(0.16, 0.88, 1.0),
    trimEmissive: new Color3(0.08, 0.56, 0.82),
    glowHex: '#22d3ee',
    moteHex: '#f472b6',
    moteCount: 16,
    moteDrift: 'rise',
  },
  emerald: {
    daisColor: new Color3(0.05, 0.11, 0.08),
    trimColor: new Color3(0.82, 0.68, 0.32),
    trimEmissive: new Color3(0.1, 0.38, 0.22),
    glowHex: '#34d399',
    moteHex: '#a7f3d0',
    moteCount: 16,
    moteDrift: 'float',
  },
  atlantis: {
    daisColor: new Color3(0.04, 0.11, 0.16),
    trimColor: new Color3(0.78, 0.68, 0.42),
    trimEmissive: new Color3(0.08, 0.42, 0.58),
    glowHex: '#38bdf8',
    moteHex: '#bae6fd',
    moteCount: 16,
    moteDrift: 'rise',
  },
  pirate: {
    daisColor: new Color3(0.14, 0.08, 0.05),
    trimColor: new Color3(0.86, 0.64, 0.24),
    trimEmissive: new Color3(0.38, 0.22, 0.04),
    glowHex: '#fbbf24',
    moteHex: '#fde68a',
    moteCount: 14,
    moteDrift: 'rise',
  },
  spaceship: {
    daisColor: new Color3(0.07, 0.09, 0.14),
    trimColor: new Color3(0.32, 0.82, 1.0),
    trimEmissive: new Color3(0.1, 0.46, 0.78),
    glowHex: '#38bdf8',
    moteHex: '#c084fc',
    moteCount: 16,
    moteDrift: 'rise',
  },
  celestial: {
    daisColor: new Color3(0.1, 0.15, 0.15),
    trimColor: new Color3(0.94, 0.8, 0.42),
    trimEmissive: new Color3(0.36, 0.28, 0.08),
    glowHex: '#5eead4',
    moteHex: '#fef08a',
    moteCount: 16,
    moteDrift: 'float',
  },
  skycity: {
    daisColor: new Color3(0.15, 0.17, 0.15),
    trimColor: new Color3(0.88, 0.76, 0.44),
    trimEmissive: new Color3(0.24, 0.28, 0.18),
    glowHex: '#7dd3fc',
    moteHex: '#fef9c3',
    moteCount: 14,
    moteDrift: 'float',
  },
  undead: {
    daisColor: new Color3(0.05, 0.09, 0.09),
    trimColor: new Color3(0.28, 0.86, 0.68),
    trimEmissive: new Color3(0.08, 0.48, 0.34),
    glowHex: '#34d399',
    moteHex: '#6ee7b7',
    moteCount: 18,
    moteDrift: 'rise',
  },
  castle: {
    daisColor: new Color3(0.13, 0.14, 0.12),
    trimColor: new Color3(0.82, 0.68, 0.36),
    trimEmissive: new Color3(0.28, 0.2, 0.06),
    glowHex: '#fbbf24',
    moteHex: '#bef264',
    moteCount: 14,
    moteDrift: 'float',
  },
};

/**
 * 2.5D Studio-Grade Mythic Arena Dais & Ambient Perimeter VFX Controller:
 * - ZERO crude primitive 3D sculptures or oversized dark polygons blocking the painted panorama!
 * - Each Mythic Arena uses a sleek, tightly-fitted sculpted floating courtyard platform that frames
 *   the illustrated 1024x1024 battlefield mat, bench pedestals & interest chalices while letting 70%+
 *   of the screen showcase the bespoke hand-painted 2.5D panorama world.
 * - Perimeter-only glowing filigree accents & gentle ambient motes (embers / sakura petals / neon sparks
 *   / forest fireflies / ocean bubbles) add living motion without ever cluttering or blocking combat.
 */
export function buildArenaThemeProps(
  scene: Scene,
  parentRoot: TransformNode,
  starlightRoot: TransformNode,
): ArenaThemePropsController {
  const roots: Partial<Record<ArenaThemeId, TransformNode>> = {};
  const animators: Partial<Record<ArenaThemeId, (dt: number, t: number) => void>> = {};
  let activeTheme: ArenaThemeId = 'starlight';
  let elapsed = 0;

  (Object.keys(MYTHIC_SPECS) as Exclude<ArenaThemeId, 'starlight'>[]).forEach((themeId) => {
    const spec = MYTHIC_SPECS[themeId];
    const r = new TransformNode(`arenaMythicRoot_${themeId}`, scene);
    r.parent = parentRoot;
    r.setEnabled(false);

    // ZERO solid opaque floating box dais! The feathered organic terrain mat in ArenaBuilder
    // seamlessly blends the playable ground + bench + interest chalices directly into the painted world.
    // Keep only subtle floating perimeter ambient motes (embers / sakura petals / fireflies / bubbles / soul wisps)!
    const moteMat = new StandardMaterial(`mythicMoteMat_${themeId}`, scene);
    const mc = Color3.FromHexString(spec.moteHex);
    moteMat.emissiveColor = mc;
    moteMat.diffuseColor = mc;
    moteMat.disableLighting = true;
    moteMat.alpha = 0.72;

    const motes: Array<{ mesh: Mesh; angle: number; radius: number; y: number; speed: number; phase: number }> = [];
    for (let i = 0; i < spec.moteCount; i++) {
      const mesh =
        spec.moteDrift === 'fall'
          ? MeshBuilder.CreateDisc(`mythicMote_${themeId}_${i}`, { radius: 0.14, tessellation: 5 }, scene)
          : MeshBuilder.CreateSphere(`mythicMote_${themeId}_${i}`, { diameter: 0.15, segments: 6 }, scene);
      mesh.material = moteMat;
      mesh.isPickable = false;
      mesh.parent = r;
      const angle = (i / spec.moteCount) * Math.PI * 2 + (i % 3) * 0.15;
      const radius = 10.6 + (i % 4) * 1.15;
      const y = 0.4 + (i % 5) * 0.9;
      mesh.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius * 0.88);
      motes.push({ mesh, angle, radius, y, speed: 0.45 + (i % 4) * 0.18, phase: i * 0.85 });
    }

    animators[themeId] = (dt, t) => {
      for (const m of motes) {
        if (spec.moteDrift === 'rise') {
          m.y += dt * m.speed * 1.35;
          if (m.y > 5.4) m.y = 0.35;
          const sway = Math.sin(t * 1.5 + m.phase) * 0.45;
          m.mesh.position.set(Math.cos(m.angle) * m.radius + sway, m.y, Math.sin(m.angle) * m.radius * 0.88);
        } else if (spec.moteDrift === 'fall') {
          m.y -= dt * m.speed * 1.15;
          if (m.y < 0.25) m.y = 5.4;
          const swayX = Math.sin(t * 1.4 + m.phase) * 0.9;
          const swayZ = Math.cos(t * 1.1 + m.phase) * 0.6;
          m.mesh.position.set(Math.cos(m.angle) * m.radius + swayX, m.y, Math.sin(m.angle) * m.radius * 0.88 + swayZ);
          m.mesh.rotation.x += dt * 1.8;
          m.mesh.rotation.y += dt * 1.2;
        } else {
          const a = m.angle + Math.sin(t * 0.4 + m.phase) * 0.14;
          const yy = 0.8 + Math.sin(t * 1.6 + m.phase) * 0.55 + (m.phase % 2.4);
          m.mesh.position.set(Math.cos(a) * m.radius, yy, Math.sin(a) * m.radius * 0.88);
        }
      }
    };

    roots[themeId] = r;
  });

  const setTheme = (theme: ArenaThemeId) => {
    activeTheme = theme;
    starlightRoot.setEnabled(theme === 'starlight');
    (Object.keys(roots) as ArenaThemeId[]).forEach((k) => {
      const node = roots[k];
      if (node) node.setEnabled(k === theme);
    });
  };

  const update = (dt: number) => {
    elapsed += dt;
    const fn = animators[activeTheme];
    if (fn) fn(dt, elapsed);
  };

  const dispose = () => {
    Object.values(roots).forEach((node) => node?.dispose(false, true));
  };

  return { setTheme, update, dispose };
}
