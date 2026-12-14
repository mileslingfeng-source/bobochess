import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { createRuneRingTexture } from '../proceduralTextures';
import type { LoadedCharacterView } from '../CharacterView';
import type { HeroRole, Team, UnitAnimState } from '../types';

export type MotionStyle = 'paladin' | 'agile' | 'caster' | 'levitating' | 'feral' | 'colossus';
export type TorsoArchetype = 'heroicMale' | 'muscularBrawler' | 'athleticFemale' | 'petiteYordle' | 'petiteGirl';

export interface BespokeChampionRig {
  bodyGroup: TransformNode;
  torsoNode: TransformNode;
  headNode: TransformNode;
  leftArm: TransformNode;
  rightArm: TransformNode;
  leftForearm?: TransformNode;
  rightForearm?: TransformNode;
  leftLeg: TransformNode;
  rightLeg: TransformNode;
  capeNode?: TransformNode;
  wingLeft?: TransformNode;
  wingRight?: TransformNode;
  tailNode?: TransformNode;
  orbitNode?: TransformNode;
  tentacles?: TransformNode[];
  floatProps?: TransformNode[];
  motionStyle: MotionStyle;
  headHeight: number;
  muzzleOffset: Vector3;
  baseHoverY: number;
  baseScale: number;
  label: string;
}

export interface SculptContext {
  scene: Scene;
  uid: string;
  meshes: Mesh[];
  pbrMats: PBRMaterial[];
  stdMats: StandardMaterial[];
  pbr: (
    tag: string,
    hex: string,
    opts?: {
      metallic?: number;
      roughness?: number;
      emissiveHex?: string;
      emissiveScale?: number;
      textureKind?: 'armor' | 'cloth' | 'magma' | 'fur';
      alpha?: number;
    },
  ) => PBRMaterial;
  glow: (tag: string, hex: string, alpha?: number) => StandardMaterial;
  add: (mesh: Mesh, parent: TransformNode, mat: PBRMaterial | StandardMaterial) => Mesh;
}

// Per-scene procedural hand-painted detail textures (zero duplicate GPU uploads!)
const sceneTexCache = new WeakMap<Scene, Map<string, DynamicTexture>>();

function getStylizedTexture(scene: Scene, kind: 'armor' | 'cloth' | 'magma' | 'fur'): DynamicTexture {
  let cache = sceneTexCache.get(scene);
  if (!cache) {
    cache = new Map();
    sceneTexCache.set(scene, cache);
  }
  const existing = cache.get(kind);
  if (existing) return existing;

  const tex = new DynamicTexture(`stylizedTex_${kind}`, 128, scene, true);
  const ctx = tex.getContext();
  if (kind === 'armor') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, '#e8edf7');
    grad.addColorStop(0.62, '#c5cee0');
    grad.addColorStop(1, '#9ca8be');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    // Subtle hand-painted brushed metal highlight lines & armor bevel seam
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 120, 120);
    ctx.strokeStyle = 'rgba(20,30,55,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.stroke();
  } else if (kind === 'cloth') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#e2e6f0');
    grad.addColorStop(1, '#a9b2c6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = 0; x < 128; x += 8) {
      ctx.fillRect(x, 0, 3, 128);
    }
  } else if (kind === 'magma') {
    ctx.fillStyle = '#a0a0a0';
    ctx.fillRect(0, 0, 128, 128);
    // Volcanic stone grain + hot ember fracture veins
    for (let i = 0; i < 180; i++) {
      const rx = (i * 47) % 128;
      const ry = (i * 83) % 128;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(40,32,30,0.45)' : 'rgba(210,195,180,0.22)';
      ctx.fillRect(rx, ry, 5, 4);
    }
    ctx.strokeStyle = '#ff9838';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(44, 52);
    ctx.lineTo(28, 96);
    ctx.lineTo(68, 128);
    ctx.moveTo(44, 52);
    ctx.lineTo(106, 74);
    ctx.stroke();
  } else {
    // Stylized directional fur shading
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#f2f6fa');
    grad.addColorStop(0.55, '#cad4df');
    grad.addColorStop(1, '#8d99a8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 64; i++) {
      const x = (i * 19) % 128;
      const y = (i * 37) % 116;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 3, y + 12);
      ctx.stroke();
    }
  }
  tex.update();
  cache.set(kind, tex);
  return tex;
}

export function createSculptContext(scene: Scene, uid: string): SculptContext {
  const meshes: Mesh[] = [];
  const pbrMats: PBRMaterial[] = [];
  const stdMats: StandardMaterial[] = [];

  const pbr: SculptContext['pbr'] = (tag, hex, opts = {}) => {
    const m = new PBRMaterial(`c1_${uid}_${tag}_${pbrMats.length}`, scene);
    m.albedoColor = Color3.FromHexString(hex);
    m.metallic = opts.metallic ?? 0.28;
    m.roughness = opts.roughness ?? 0.44;
    if (opts.emissiveHex) {
      m.emissiveColor = Color3.FromHexString(opts.emissiveHex).scale(opts.emissiveScale ?? 0.35);
    } else {
      m.emissiveColor = Color3.FromHexString(hex).scale(0.05);
    }
    if (opts.textureKind) {
      m.albedoTexture = getStylizedTexture(scene, opts.textureKind);
    }
    if (opts.alpha !== undefined && opts.alpha < 1) {
      m.alpha = opts.alpha;
      m.backFaceCulling = false;
    }
    pbrMats.push(m);
    return m;
  };

  const glow: SculptContext['glow'] = (tag, hex, alpha = 1) => {
    const m = new StandardMaterial(`c1g_${uid}_${tag}_${stdMats.length}`, scene);
    const c = Color3.FromHexString(hex);
    m.emissiveColor = c;
    m.diffuseColor = c;
    m.disableLighting = true;
    if (alpha < 1) {
      m.alpha = alpha;
      m.backFaceCulling = false;
    }
    stdMats.push(m);
    return m;
  };

  const add: SculptContext['add'] = (mesh, parent, mat) => {
    mesh.parent = parent;
    mesh.material = mat;
    meshes.push(mesh);
    return mesh;
  };

  return { scene, uid, meshes, pbrMats, stdMats, pbr, glow, add };
}

/**
 * Lathe-sculpted stylized humanoid torso matching authentic League of Legends proportions
 * (broad V-taper paladin, muscular brawler, graceful female silhouette, compact Yordle, or petite mage).
 */
export function buildSculptedTorso(
  ctx: SculptContext,
  parent: TransformNode,
  archetype: TorsoArchetype,
  mainMat: PBRMaterial,
  beltMat: PBRMaterial,
  trimMat?: PBRMaterial | StandardMaterial,
): Mesh {
  let profile: Vector3[];
  let sx = 1.0;
  let sz = 0.78;

  if (archetype === 'heroicMale') {
    profile = [
      new Vector3(0.01, 0.0, 0),
      new Vector3(0.24, 0.04, 0),
      new Vector3(0.22, 0.2, 0),
      new Vector3(0.21, 0.36, 0),
      new Vector3(0.32, 0.56, 0),
      new Vector3(0.37, 0.72, 0),
      new Vector3(0.28, 0.82, 0),
      new Vector3(0.13, 0.86, 0),
      new Vector3(0.01, 0.87, 0),
    ];
    sx = 1.08;
    sz = 0.74;
  } else if (archetype === 'muscularBrawler') {
    profile = [
      new Vector3(0.01, 0.0, 0),
      new Vector3(0.27, 0.04, 0),
      new Vector3(0.26, 0.22, 0),
      new Vector3(0.34, 0.44, 0),
      new Vector3(0.42, 0.68, 0),
      new Vector3(0.36, 0.82, 0),
      new Vector3(0.16, 0.88, 0),
      new Vector3(0.01, 0.89, 0),
    ];
    sx = 1.12;
    sz = 0.8;
  } else if (archetype === 'athleticFemale') {
    profile = [
      new Vector3(0.01, 0.0, 0),
      new Vector3(0.23, 0.04, 0),
      new Vector3(0.2, 0.16, 0),
      new Vector3(0.15, 0.34, 0),
      new Vector3(0.24, 0.54, 0),
      new Vector3(0.25, 0.66, 0),
      new Vector3(0.18, 0.76, 0),
      new Vector3(0.1, 0.8, 0),
      new Vector3(0.01, 0.81, 0),
    ];
    sx = 1.04;
    sz = 0.74;
  } else if (archetype === 'petiteYordle') {
    profile = [
      new Vector3(0.01, 0.0, 0),
      new Vector3(0.24, 0.04, 0),
      new Vector3(0.22, 0.24, 0),
      new Vector3(0.25, 0.46, 0),
      new Vector3(0.2, 0.58, 0),
      new Vector3(0.12, 0.62, 0),
      new Vector3(0.01, 0.63, 0),
    ];
    sx = 1.04;
    sz = 0.86;
  } else {
    // petiteGirl (flared gothic tunic/dress)
    profile = [
      new Vector3(0.38, -0.22, 0),
      new Vector3(0.31, -0.02, 0),
      new Vector3(0.22, 0.16, 0),
      new Vector3(0.16, 0.3, 0),
      new Vector3(0.21, 0.48, 0),
      new Vector3(0.18, 0.6, 0),
      new Vector3(0.1, 0.64, 0),
      new Vector3(0.01, 0.65, 0),
    ];
    sx = 1.02;
    sz = 0.88;
  }

  const torso = ctx.add(
    MeshBuilder.CreateLathe(`torso_${ctx.uid}`, { shape: profile, tessellation: 16 }, ctx.scene),
    parent,
    mainMat,
  );
  torso.scaling.set(sx, 1, sz);

  // Sculpted waist belt & buckle
  const beltY = archetype === 'petiteYordle' ? 0.16 : archetype === 'petiteGirl' ? 0.28 : 0.22;
  const beltDiam = archetype === 'muscularBrawler' ? 0.56 : archetype === 'athleticFemale' ? 0.36 : 0.48;
  const belt = ctx.add(
    MeshBuilder.CreateTorus(`belt_${ctx.uid}`, { diameter: beltDiam, thickness: 0.075, tessellation: 16 }, ctx.scene),
    parent,
    beltMat,
  );
  belt.position.set(0, beltY, 0);
  belt.scaling.set(sx * 0.98, 1.15, sz * 0.98);

  if (trimMat) {
    const buckle = ctx.add(
      MeshBuilder.CreateBox(`buckle_${ctx.uid}`, { width: 0.14, height: 0.12, depth: 0.08 }, ctx.scene),
      parent,
      trimMat,
    );
    buckle.position.set(0, beltY, beltDiam * sz * 0.5 + 0.01);
  }
  return torso;
}

/**
 * Refined League-style stylized head with tapered chin, glowing irises, white specular glints & expressive brows.
 */
export function buildSculptedHead(
  ctx: SculptContext,
  parent: TransformNode,
  opts: {
    skinHex: string;
    eyeHex: string;
    browHex: string;
    scale?: number;
    yordle?: boolean;
    eyePatchLeft?: boolean;
    fierceBrows?: boolean;
    smile?: boolean;
    maskCovered?: boolean;
  },
): TransformNode {
  const head = new TransformNode(`head_${ctx.uid}`, ctx.scene);
  head.parent = parent;
  const s = opts.scale ?? 1.0;

  const skin = ctx.pbr('skin', opts.skinHex, { metallic: 0.02, roughness: 0.62 });
  const eyeGlow = ctx.glow('eyeIris', opts.eyeHex);
  const eyeDark = ctx.pbr('eyeSocket', '#0f1320', { metallic: 0.08, roughness: 0.25 });
  const glintMat = ctx.glow('eyeGlint', '#ffffff');
  const browMat = ctx.pbr('brow', opts.browHex, { metallic: 0.05, roughness: 0.55 });

  // Cranium + tapered sculpted jaw (NOT a bare ball!)
  const cranium = ctx.add(
    MeshBuilder.CreateSphere(
      `cranium_${ctx.uid}`,
      { diameterX: (opts.yordle ? 0.52 : 0.42) * s, diameterY: (opts.yordle ? 0.46 : 0.46) * s, diameterZ: (opts.yordle ? 0.48 : 0.42) * s, segments: 14 },
      ctx.scene,
    ),
    head,
    skin,
  );
  cranium.position.set(0, 0.22 * s, 0);

  if (!opts.yordle) {
    const chin = ctx.add(
      MeshBuilder.CreateCylinder(
        `chin_${ctx.uid}`,
        { diameterTop: 0.28 * s, diameterBottom: 0.11 * s, height: 0.16 * s, tessellation: 10 },
        ctx.scene,
      ),
      head,
      skin,
    );
    chin.position.set(0, 0.04 * s, 0.04 * s);
    chin.scaling.set(1.0, 1.0, 0.85);
  }

  // Stylized neck
  const neck = ctx.add(
    MeshBuilder.CreateCylinder(`neck_${ctx.uid}`, { diameterTop: 0.15 * s, diameterBottom: 0.19 * s, height: 0.16 * s, tessellation: 10 }, ctx.scene),
    head,
    skin,
  );
  neck.position.set(0, -0.04 * s, 0);

  if (!opts.maskCovered) {
    // Nose bridge
    const nose = ctx.add(
      MeshBuilder.CreateCylinder(`nose_${ctx.uid}`, { diameterTop: 0.025 * s, diameterBottom: 0.06 * s, height: 0.08 * s, tessellation: 5 }, ctx.scene),
      head,
      skin,
    );
    nose.position.set(0, 0.17 * s, (opts.yordle ? 0.23 : 0.21) * s);
    nose.rotation.x = 0.35;

    // Expressive stylized eyes with dark lash rim, glowing iris & highlight glint
    const eyeZ = (opts.yordle ? 0.21 : 0.19) * s;
    const eyeSep = (opts.yordle ? 0.115 : 0.088) * s;
    const eyeY = (opts.yordle ? 0.22 : 0.21) * s;

    for (const side of [-1, 1]) {
      if (opts.eyePatchLeft && side === -1) {
        const patch = ctx.add(
          MeshBuilder.CreateCylinder(`eyepatch_${ctx.uid}`, { diameter: 0.12 * s, height: 0.03 * s, tessellation: 10 }, ctx.scene),
          head,
          eyeDark,
        );
        patch.position.set(-eyeSep, eyeY, eyeZ + 0.015 * s);
        patch.rotation.x = Math.PI * 0.5;
        continue;
      }
      const sock = ctx.add(
        MeshBuilder.CreateSphere(`esock_${side}_${ctx.uid}`, { diameterX: (opts.yordle ? 0.115 : 0.085) * s, diameterY: (opts.yordle ? 0.115 : 0.075) * s, diameterZ: 0.04 * s, segments: 8 }, ctx.scene),
        head,
        eyeDark,
      );
      sock.position.set(side * eyeSep, eyeY, eyeZ);

      const iris = ctx.add(
        MeshBuilder.CreateSphere(`eiris_${side}_${ctx.uid}`, { diameterX: (opts.yordle ? 0.08 : 0.06) * s, diameterY: (opts.yordle ? 0.085 : 0.058) * s, diameterZ: 0.03 * s, segments: 8 }, ctx.scene),
        head,
        eyeGlow,
      );
      iris.position.set(side * eyeSep, eyeY, eyeZ + 0.014 * s);

      const glint = ctx.add(
        MeshBuilder.CreateSphere(`eglint_${side}_${ctx.uid}`, { diameter: 0.025 * s, segments: 6 }, ctx.scene),
        head,
        glintMat,
      );
      glint.position.set(side * eyeSep + 0.018 * s, eyeY + 0.02 * s, eyeZ + 0.026 * s);

      const brow = ctx.add(
        MeshBuilder.CreateBox(`brow_${side}_${ctx.uid}`, { width: 0.1 * s, height: 0.026 * s, depth: 0.03 * s }, ctx.scene),
        head,
        browMat,
      );
      brow.position.set(side * eyeSep, eyeY + (opts.yordle ? 0.072 : 0.054) * s, eyeZ + 0.01 * s);
      brow.rotation.z = opts.fierceBrows ? -side * 0.28 : side * 0.1;
    }

    if (opts.smile) {
      const blushMat = ctx.glow('cheekBlush', '#ff8aa8', 0.55);
      for (const side of [-1, 1]) {
        const bl = ctx.add(
          MeshBuilder.CreateSphere(`blush_${side}_${ctx.uid}`, { diameterX: 0.07 * s, diameterY: 0.038 * s, diameterZ: 0.02 * s }, ctx.scene),
          head,
          blushMat,
        );
        bl.position.set(side * (eyeSep + 0.045 * s), eyeY - 0.055 * s, eyeZ - 0.01 * s);
      }
    }
  }

  return head;
}

/**
 * Articulated tapered arm with sculpted upper arm, optional shoulder pauldron, elbow/forearm pivot & gauntlet hand.
 */
export function buildArticulatedArm(
  ctx: SculptContext,
  parent: TransformNode,
  side: -1 | 1,
  opts: {
    shoulderPos: Vector3;
    upperLen: number;
    foreLen: number;
    thickness: number;
    upperMat: PBRMaterial | StandardMaterial;
    foreMat: PBRMaterial | StandardMaterial;
    handMat: PBRMaterial | StandardMaterial;
    pauldronMat?: PBRMaterial | StandardMaterial;
    pauldronTrimMat?: PBRMaterial | StandardMaterial;
    pauldronScale?: number;
  },
): { shoulder: TransformNode; forearm: TransformNode; handSocket: TransformNode } {
  const shoulder = new TransformNode(`armS_${side}_${ctx.uid}`, ctx.scene);
  shoulder.parent = parent;
  shoulder.position.copyFrom(opts.shoulderPos);

  if (opts.pauldronMat) {
    const ps = opts.pauldronScale ?? 1.0;
    const pauldron = ctx.add(
      MeshBuilder.CreateSphere(`pauld_${side}_${ctx.uid}`, { diameterX: 0.34 * ps, diameterY: 0.26 * ps, diameterZ: 0.34 * ps, segments: 12 }, ctx.scene),
      shoulder,
      opts.pauldronMat,
    );
    pauldron.position.set(side * 0.05 * ps, 0.06 * ps, 0);
    pauldron.rotation.z = -side * 0.25;
    if (opts.pauldronTrimMat) {
      const rim = ctx.add(
        MeshBuilder.CreateTorus(`pRim_${side}_${ctx.uid}`, { diameter: 0.32 * ps, thickness: 0.042 * ps, tessellation: 14 }, ctx.scene),
        shoulder,
        opts.pauldronTrimMat,
      );
      rim.position.set(side * 0.07 * ps, 0.02 * ps, 0);
      rim.rotation.z = -side * 0.42;
    }
  }

  const upper = ctx.add(
    MeshBuilder.CreateCylinder(
      `uArm_${side}_${ctx.uid}`,
      { diameterTop: opts.thickness * 1.15, diameterBottom: opts.thickness * 0.88, height: opts.upperLen, tessellation: 10 },
      ctx.scene,
    ),
    shoulder,
    opts.upperMat,
  );
  upper.position.set(0, -opts.upperLen * 0.5, 0);

  const forearm = new TransformNode(`armF_${side}_${ctx.uid}`, ctx.scene);
  forearm.parent = shoulder;
  forearm.position.set(0, -opts.upperLen, 0);

  const fMesh = ctx.add(
    MeshBuilder.CreateCylinder(
      `fArm_${side}_${ctx.uid}`,
      { diameterTop: opts.thickness * 0.92, diameterBottom: opts.thickness * 0.78, height: opts.foreLen, tessellation: 10 },
      ctx.scene,
    ),
    forearm,
    opts.foreMat,
  );
  fMesh.position.set(0, -opts.foreLen * 0.5, 0);

  const handSocket = new TransformNode(`hand_${side}_${ctx.uid}`, ctx.scene);
  handSocket.parent = forearm;
  handSocket.position.set(0, -opts.foreLen, 0);

  ctx.add(
    MeshBuilder.CreateSphere(`fist_${side}_${ctx.uid}`, { diameter: opts.thickness * 1.05, segments: 8 }, ctx.scene),
    handSocket,
    opts.handMat,
  );

  return { shoulder, forearm, handSocket };
}

/**
 * Articulated tapered leg with armored greave/boot & grounded foot silhouette.
 */
export function buildArticulatedLeg(
  ctx: SculptContext,
  parent: TransformNode,
  side: -1 | 1,
  opts: {
    hipPos: Vector3;
    thighLen: number;
    shinLen: number;
    thickness: number;
    thighMat: PBRMaterial | StandardMaterial;
    bootMat: PBRMaterial | StandardMaterial;
    trimMat?: PBRMaterial | StandardMaterial;
  },
): TransformNode {
  const leg = new TransformNode(`leg_${side}_${ctx.uid}`, ctx.scene);
  leg.parent = parent;
  leg.position.copyFrom(opts.hipPos);

  const thigh = ctx.add(
    MeshBuilder.CreateCylinder(
      `thigh_${side}_${ctx.uid}`,
      { diameterTop: opts.thickness * 1.2, diameterBottom: opts.thickness * 0.9, height: opts.thighLen, tessellation: 10 },
      ctx.scene,
    ),
    leg,
    opts.thighMat,
  );
  thigh.position.set(0, -opts.thighLen * 0.5, 0);

  const shin = ctx.add(
    MeshBuilder.CreateCylinder(
      `shin_${side}_${ctx.uid}`,
      { diameterTop: opts.thickness * 0.98, diameterBottom: opts.thickness * 0.82, height: opts.shinLen, tessellation: 10 },
      ctx.scene,
    ),
    leg,
    opts.bootMat,
  );
  shin.position.set(0, -opts.thighLen - opts.shinLen * 0.5, 0);

  if (opts.trimMat) {
    const knee = ctx.add(
      MeshBuilder.CreateSphere(`knee_${side}_${ctx.uid}`, { diameter: opts.thickness * 1.08, segments: 8 }, ctx.scene),
      leg,
      opts.trimMat,
    );
    knee.position.set(0, -opts.thighLen, opts.thickness * 0.25);
  }

  const foot = ctx.add(
    MeshBuilder.CreateBox(
      `foot_${side}_${ctx.uid}`,
      { width: opts.thickness * 1.05, height: opts.thickness * 0.56, depth: opts.thickness * 1.75 },
      ctx.scene,
    ),
    leg,
    opts.bootMat,
  );
  foot.position.set(0, -opts.thighLen - opts.shinLen + opts.thickness * 0.16, opts.thickness * 0.32);

  return leg;
}

/**
 * Draped multi-layered stylized cape / coat tail that billows naturally behind the champion.
 */
export function buildFlowingCape(
  ctx: SculptContext,
  parent: TransformNode,
  opts: {
    attachPos: Vector3;
    topWidth: number;
    bottomWidth: number;
    length: number;
    mainMat: PBRMaterial;
    trimMat?: PBRMaterial;
  },
): TransformNode {
  const cape = new TransformNode(`cape_${ctx.uid}`, ctx.scene);
  cape.parent = parent;
  cape.position.copyFrom(opts.attachPos);

  const segs = 3;
  const segLen = opts.length / segs;
  for (let i = 0; i < segs; i++) {
    const frac = i / segs;
    const w = opts.topWidth + (opts.bottomWidth - opts.topWidth) * (frac + 0.35);
    const panel = ctx.add(
      MeshBuilder.CreateBox(`capeSeg_${i}_${ctx.uid}`, { width: w, height: segLen * 1.08, depth: 0.045 }, ctx.scene),
      cape,
      opts.mainMat,
    );
    panel.position.set(0, -segLen * (i + 0.5), -0.05 - i * 0.11);
    panel.rotation.x = 0.22 + i * 0.09;
  }
  if (opts.trimMat) {
    const hem = ctx.add(
      MeshBuilder.CreateBox(`capeHem_${ctx.uid}`, { width: opts.bottomWidth * 1.02, height: 0.08, depth: 0.055 }, ctx.scene),
      cape,
      opts.trimMat,
    );
    hem.position.set(0, -opts.length, -0.05 - segs * 0.1);
    hem.rotation.x = 0.42;
  }
  return cape;
}

/**
 * Curved tapered organic Tube (for horns, curved hair ponytails, spirit tentacles, crescent staves, dragon tails!).
 */
export function buildTaperedCurve(
  ctx: SculptContext,
  parent: TransformNode,
  name: string,
  points: Vector3[],
  startRadius: number,
  endRadius: number,
  mat: PBRMaterial | StandardMaterial,
  tessellation = 10,
): Mesh {
  const mesh = MeshBuilder.CreateTube(
    `${name}_${ctx.uid}`,
    {
      path: points,
      radiusFunction: (i) => {
        const t = i / Math.max(1, points.length - 1);
        return startRadius * (1 - t) + endRadius * t;
      },
      tessellation,
      cap: Mesh.CAP_ALL,
    },
    ctx.scene,
  );
  return ctx.add(mesh, parent, mat);
}

/**
 * Sculpted iconic League-style broadsword / blade with beveled fuller, crossguard, pommel & glowing rune core!
 */
export function buildHeroicSword(
  ctx: SculptContext,
  parent: TransformNode,
  opts: {
    bladeLength: number;
    bladeWidth: number;
    bladeMat: PBRMaterial;
    hiltMat: PBRMaterial;
    coreMat: StandardMaterial;
  },
): TransformNode {
  const sword = new TransformNode(`sword_${ctx.uid}`, ctx.scene);
  sword.parent = parent;

  // Leather grip + pommel
  ctx.add(
    MeshBuilder.CreateCylinder(`grip_${ctx.uid}`, { diameter: 0.075, height: 0.34, tessellation: 8 }, ctx.scene),
    sword,
    opts.hiltMat,
  );
  const pommel = ctx.add(
    MeshBuilder.CreatePolyhedron(`pom_${ctx.uid}`, { type: 1, size: 0.08 }, ctx.scene),
    sword,
    opts.hiltMat,
  );
  pommel.position.y = -0.2;

  // Sculpted winged crossguard
  const guard = ctx.add(
    MeshBuilder.CreateBox(`guard_${ctx.uid}`, { width: opts.bladeWidth * 2.4, height: 0.11, depth: 0.12 }, ctx.scene),
    sword,
    opts.hiltMat,
  );
  guard.position.y = 0.18;

  const gem = ctx.add(
    MeshBuilder.CreatePolyhedron(`sGem_${ctx.uid}`, { type: 1, size: 0.085 }, ctx.scene),
    sword,
    opts.coreMat,
  );
  gem.position.set(0, 0.2, 0.06);

  // Main beveled blade body
  const blade = ctx.add(
    MeshBuilder.CreateBox(`blade_${ctx.uid}`, { width: opts.bladeWidth, height: opts.bladeLength * 0.78, depth: 0.055 }, ctx.scene),
    sword,
    opts.bladeMat,
  );
  blade.position.y = 0.22 + opts.bladeLength * 0.39;

  // Luminous rune fuller stripe down center of blade
  const fuller = ctx.add(
    MeshBuilder.CreateBox(`fuller_${ctx.uid}`, { width: opts.bladeWidth * 0.34, height: opts.bladeLength * 0.68, depth: 0.068 }, ctx.scene),
    sword,
    opts.coreMat,
  );
  fuller.position.y = 0.26 + opts.bladeLength * 0.34;

  // Razor pointed blade tip
  const tip = ctx.add(
    MeshBuilder.CreateCylinder(
      `tip_${ctx.uid}`,
      { diameterTop: 0.01, diameterBottom: opts.bladeWidth * 1.12, height: opts.bladeLength * 0.26, tessellation: 4 },
      ctx.scene,
    ),
    sword,
    opts.bladeMat,
  );
  tip.position.y = 0.22 + opts.bladeLength * 0.78 + opts.bladeLength * 0.13;
  tip.rotation.y = Math.PI * 0.25;
  tip.scaling.set(1, 1, 0.36);

  return sword;
}

/**
 * Sculpted curved energy/recurve bow with glowing bowstring & nocked arrow tip!
 */
export function buildHeroicBow(
  ctx: SculptContext,
  parent: TransformNode,
  opts: {
    bowMat: PBRMaterial;
    glowMat: StandardMaterial;
    scale?: number;
  },
): TransformNode {
  const bow = new TransformNode(`bow_${ctx.uid}`, ctx.scene);
  bow.parent = parent;
  const s = opts.scale ?? 1.0;

  buildTaperedCurve(
    ctx,
    bow,
    'bowArc',
    [
      new Vector3(0, -0.68 * s, -0.18 * s),
      new Vector3(0, -0.34 * s, 0.18 * s),
      new Vector3(0, 0, 0.26 * s),
      new Vector3(0, 0.34 * s, 0.18 * s),
      new Vector3(0, 0.68 * s, -0.18 * s),
    ],
    0.042 * s,
    0.042 * s,
    opts.bowMat,
    10,
  );
  const str = ctx.add(
    MeshBuilder.CreateCylinder(`bowStr_${ctx.uid}`, { diameter: 0.018 * s, height: 1.32 * s, tessellation: 6 }, ctx.scene),
    bow,
    opts.glowMat,
  );
  str.position.set(0, 0, -0.15 * s);
  const arrow = ctx.add(
    MeshBuilder.CreateCylinder(`bowArr_${ctx.uid}`, { diameterTop: 0.012 * s, diameterBottom: 0.048 * s, height: 0.85 * s, tessellation: 5 }, ctx.scene),
    bow,
    opts.glowMat,
  );
  arrow.rotation.x = Math.PI * 0.5;
  arrow.position.set(0, 0, 0.26 * s);
  return bow;
}

/**
 * Sculpted ornate Polearm / Axe / Halberd / Scythe / Spear / Hammer!
 */
export function buildHeroicPolearm(
  ctx: SculptContext,
  parent: TransformNode,
  opts: {
    kind: 'axe' | 'scythe' | 'spear' | 'halberd' | 'mace' | 'hammer';
    shaftLen: number;
    shaftMat: PBRMaterial;
    headMat: PBRMaterial;
    glowMat: StandardMaterial;
  },
): TransformNode {
  const weap = new TransformNode(`pole_${opts.kind}_${ctx.uid}`, ctx.scene);
  weap.parent = parent;
  ctx.add(
    MeshBuilder.CreateCylinder(`pSh_${ctx.uid}`, { diameter: 0.072, height: opts.shaftLen, tessellation: 8 }, ctx.scene),
    weap,
    opts.shaftMat,
  ).position.y = opts.shaftLen * 0.35;

  const topY = opts.shaftLen * 0.85;
  if (opts.kind === 'axe' || opts.kind === 'halberd') {
    for (const side of opts.kind === 'axe' ? [-1, 1] : [1]) {
      const blade = ctx.add(
        MeshBuilder.CreateBox(`axeBl_${side}_${ctx.uid}`, { width: 0.42, height: 0.46, depth: 0.06 }, ctx.scene),
        weap,
        opts.headMat,
      );
      blade.position.set(side * 0.22, topY - 0.1, 0);
      blade.rotation.z = side * -0.16;
      const edge = ctx.add(
        MeshBuilder.CreateBox(`axeEd_${side}_${ctx.uid}`, { width: 0.08, height: 0.44, depth: 0.072 }, ctx.scene),
        weap,
        opts.glowMat,
      );
      edge.position.set(side * 0.42, topY - 0.1, 0);
      edge.rotation.z = side * -0.16;
    }
    if (opts.kind === 'halberd') {
      ctx.add(
        MeshBuilder.CreateCylinder(`halbSp_${ctx.uid}`, { diameterTop: 0.015, diameterBottom: 0.14, height: 0.46, tessellation: 4 }, ctx.scene),
        weap,
        opts.glowMat,
      ).position.y = topY + 0.26;
    }
  } else if (opts.kind === 'scythe') {
    buildTaperedCurve(
      ctx,
      weap,
      'scytheArc',
      [
        new Vector3(0, topY, 0),
        new Vector3(0.36, topY + 0.14, 0),
        new Vector3(0.76, topY - 0.04, 0),
        new Vector3(0.92, topY - 0.42, 0),
      ],
      0.1,
      0.015,
      opts.glowMat,
      10,
    );
  } else if (opts.kind === 'spear') {
    ctx.add(
      MeshBuilder.CreateCylinder(`spTip_${ctx.uid}`, { diameterTop: 0.012, diameterBottom: 0.18, height: 0.62, tessellation: 4 }, ctx.scene),
      weap,
      opts.glowMat,
    ).position.y = topY + 0.26;
    ctx.add(
      MeshBuilder.CreateTorus(`spCol_${ctx.uid}`, { diameter: 0.22, thickness: 0.048, tessellation: 10 }, ctx.scene),
      weap,
      opts.headMat,
    ).position.y = topY - 0.06;
  } else if (opts.kind === 'mace') {
    ctx.add(
      MeshBuilder.CreatePolyhedron(`maceH_${ctx.uid}`, { type: 1, size: 0.34 }, ctx.scene),
      weap,
      opts.headMat,
    ).position.y = topY;
    ctx.add(
      MeshBuilder.CreateTorus(`maceG_${ctx.uid}`, { diameter: 0.42, thickness: 0.055, tessellation: 12 }, ctx.scene),
      weap,
      opts.glowMat,
    ).position.y = topY;
  } else {
    const h = ctx.add(
      MeshBuilder.CreateCylinder(`hamH_${ctx.uid}`, { diameter: 0.42, height: 0.72, tessellation: 8 }, ctx.scene),
      weap,
      opts.headMat,
    );
    h.position.y = topY;
    h.rotation.z = Math.PI * 0.5;
    ctx.add(
      MeshBuilder.CreateTorus(`hamG_${ctx.uid}`, { diameter: 0.44, thickness: 0.06, tessellation: 12 }, ctx.scene),
      weap,
      opts.glowMat,
    ).position.y = topY;
  }
  return weap;
}

/**
 * Sculpted Arcane / Elemental Staff with luminous crystal finial!
 */
export function buildHeroicStaff(
  ctx: SculptContext,
  parent: TransformNode,
  opts: {
    shaftLen: number;
    shaftMat: PBRMaterial;
    trimMat: PBRMaterial;
    glowMat: StandardMaterial;
  },
): TransformNode {
  const staff = new TransformNode(`staff_${ctx.uid}`, ctx.scene);
  staff.parent = parent;
  ctx.add(
    MeshBuilder.CreateCylinder(`stSh_${ctx.uid}`, { diameter: 0.068, height: opts.shaftLen, tessellation: 8 }, ctx.scene),
    staff,
    opts.shaftMat,
  ).position.y = opts.shaftLen * 0.35;
  const topY = opts.shaftLen * 0.88;
  ctx.add(
    MeshBuilder.CreateTorus(`stRing_${ctx.uid}`, { diameter: 0.34, thickness: 0.055, tessellation: 14 }, ctx.scene),
    staff,
    opts.trimMat,
  ).position.y = topY;
  ctx.add(
    MeshBuilder.CreatePolyhedron(`stGem_${ctx.uid}`, { type: 1, size: 0.16 }, ctx.scene),
    staff,
    opts.glowMat,
  ).position.y = topY;
  return staff;
}

/**
 * Wraps any bespoke sculpted champion rig into a full-featured LoadedCharacterView
 * with 100% combat animation, 2★/3★ star ascension armor, status VFX, picking & corpse sink parity!
 */
export function wrapBespokeChampionRig(
  scene: Scene,
  uid: string,
  team: Team,
  shadowGenerator: ShadowGenerator,
  ctx: SculptContext,
  rig: BespokeChampionRig,
  modelKey = 'champion',
): LoadedCharacterView {
  const root = new TransformNode(`unit_root_${uid}`, scene);
  const modelRoot = new TransformNode(`unit_model_${uid}`, scene);
  modelRoot.parent = root;
  rig.bodyGroup.parent = modelRoot;

  // Enable shadow casting & drag/click picking on all sculpted champion meshes
  const originalAlbedos = new Map<PBRMaterial, Color3>();
  const originalEmissives = new Map<PBRMaterial, Color3>();
  const originalMetallics = new Map<PBRMaterial, number>();
  const originalRoughnesses = new Map<PBRMaterial, number>();
  const originalStdEmissives = new Map<StandardMaterial, Color3>();
  const originalStdDiffuses = new Map<StandardMaterial, Color3>();
  for (const m of ctx.pbrMats) {
    originalAlbedos.set(m, m.albedoColor.clone());
    originalEmissives.set(m, m.emissiveColor.clone());
    originalMetallics.set(m, m.metallic ?? 0.18);
    originalRoughnesses.set(m, m.roughness ?? 0.55);
  }
  for (const m of ctx.stdMats) {
    originalStdEmissives.set(m, m.emissiveColor.clone());
    originalStdDiffuses.set(m, m.diffuseColor.clone());
  }
  for (const mesh of ctx.meshes) {
    mesh.isPickable = true;
    mesh.receiveShadows = true;
    mesh.metadata = { unitUid: uid };
    shadowGenerator.addShadowCaster(mesh);
  }

  // Team ground rune ring (PICKABLE! Clicking the foot disc selects & drags the champion effortlessly!)
  const teamRingHex = team === 'player' ? '#4ce6ff' : '#ff465f';
  const baseRingTex = createRuneRingTexture(scene, teamRingHex);
  const baseRingMat = new StandardMaterial(`c1RingMat_${uid}`, scene);
  baseRingMat.diffuseTexture = baseRingTex;
  baseRingMat.emissiveTexture = baseRingTex;
  baseRingMat.opacityTexture = baseRingTex;
  baseRingMat.emissiveColor = Color3.FromHexString(teamRingHex);
  baseRingMat.disableLighting = true;
  baseRingMat.backFaceCulling = false;

  const baseRing = MeshBuilder.CreateGround(`c1Ring_${uid}`, { width: 1.82, height: 1.82 }, scene);
  baseRing.position.y = 0.08;
  baseRing.material = baseRingMat;
  baseRing.parent = root;
  baseRing.isVisible = false;
  baseRing.isPickable = false;
  baseRing.metadata = { unitUid: uid };

  // Generous invisible cylindrical pick collider aligned to the foot disc so clicking EITHER the base disc
  // OR slender hero limbs (like Viego/Ahri/Lux) selects & drags 100% reliably!
  const pickCollider = MeshBuilder.CreateCylinder(
    `c1PickCol_${uid}`,
    { diameter: 1.72, height: 1.65, tessellation: 14 },
    scene,
  );
  pickCollider.position.y = 0.84;
  pickCollider.parent = root;
  pickCollider.visibility = 0;
  pickCollider.isPickable = true;
  pickCollider.metadata = { unitUid: uid };

  // Zhonya's Paradox 3D Golden Stasis Aura & Rotating Hourglass Ring
  const stasisAuraNode = new TransformNode(`c1StasisAura_${uid}`, scene);
  stasisAuraNode.parent = root;
  const stasisRingMat = new StandardMaterial(`c1StasisRingMat_${uid}`, scene);
  stasisRingMat.emissiveColor = new Color3(1.0, 0.86, 0.28);
  stasisRingMat.diffuseColor = new Color3(1.0, 0.92, 0.55);
  stasisRingMat.disableLighting = true;
  stasisRingMat.alpha = 0.9;
  const stasisOuterRing = MeshBuilder.CreateTorus(
    `c1StasisRing_${uid}`,
    { diameter: 1.96, thickness: 0.07, tessellation: 32 },
    scene,
  );
  stasisOuterRing.position.y = 0.2;
  stasisOuterRing.parent = stasisAuraNode;
  stasisOuterRing.material = stasisRingMat;
  stasisOuterRing.isPickable = false;

  const stasisShellMat = new StandardMaterial(`c1StasisShellMat_${uid}`, scene);
  stasisShellMat.emissiveColor = new Color3(1.0, 0.82, 0.2);
  stasisShellMat.diffuseColor = new Color3(1.0, 0.9, 0.45);
  stasisShellMat.alpha = 0.2;
  stasisShellMat.disableLighting = true;
  stasisShellMat.backFaceCulling = false;
  const stasisShell = MeshBuilder.CreateSphere(
    `c1StasisShell_${uid}`,
    { diameterX: 1.85, diameterY: 2.45, diameterZ: 1.85, segments: 14 },
    scene,
  );
  stasisShell.position.y = 1.05;
  stasisShell.parent = stasisAuraNode;
  stasisShell.material = stasisShellMat;
  stasisShell.isPickable = false;
  stasisAuraNode.setEnabled(false);

  // Selection ring
  const selTex = createRuneRingTexture(scene, '#ffe272');
  const selMat = new StandardMaterial(`c1SelMat_${uid}`, scene);
  selMat.diffuseTexture = selTex;
  selMat.emissiveTexture = selTex;
  selMat.opacityTexture = selTex;
  selMat.emissiveColor = new Color3(1.0, 0.88, 0.42);
  selMat.disableLighting = true;
  selMat.backFaceCulling = false;

  const selectRing = MeshBuilder.CreateGround(`c1Sel_${uid}`, { width: 2.15, height: 2.15 }, scene);
  selectRing.position.y = 0.11;
  selectRing.material = selMat;
  selectRing.parent = root;
  selectRing.isVisible = false;
  selectRing.isPickable = false;

  // Shield bubble
  const shieldMat = new StandardMaterial(`c1ShMat_${uid}`, scene);
  shieldMat.emissiveColor = new Color3(0.45, 0.86, 1.0);
  shieldMat.alpha = 0.24;
  shieldMat.backFaceCulling = false;
  shieldMat.disableLighting = true;
  const shieldBubble = MeshBuilder.CreateSphere(`c1Shield_${uid}`, { diameter: 2.05, segments: 14 }, scene);
  shieldBubble.position.y = 1.05;
  shieldBubble.material = shieldMat;
  shieldBubble.parent = root;
  shieldBubble.isVisible = false;
  shieldBubble.isPickable = false;

  // Ragnarok / CC-Immunity ring
  const ragTex = createRuneRingTexture(scene, '#ff762b');
  const ragMat = new StandardMaterial(`c1RagMat_${uid}`, scene);
  ragMat.diffuseTexture = ragTex;
  ragMat.emissiveTexture = ragTex;
  ragMat.opacityTexture = ragTex;
  ragMat.emissiveColor = new Color3(1.0, 0.48, 0.14);
  ragMat.disableLighting = true;
  ragMat.backFaceCulling = false;
  const ragRing = MeshBuilder.CreateGround(`c1Rag_${uid}`, { width: 2.35, height: 2.35 }, scene);
  ragRing.position.y = 0.13;
  ragRing.material = ragMat;
  ragRing.parent = root;
  ragRing.isVisible = false;
  ragRing.isPickable = false;

  // Death Mark X
  const deathMarkNode = new TransformNode(`c1DM_${uid}`, scene);
  deathMarkNode.parent = root;
  deathMarkNode.position.y = 2.4;
  const dmMat = new StandardMaterial(`c1DMMat_${uid}`, scene);
  dmMat.emissiveColor = new Color3(1.0, 0.15, 0.34);
  dmMat.disableLighting = true;
  for (const ang of [Math.PI * 0.25, -Math.PI * 0.25]) {
    const bar = MeshBuilder.CreateBox(`c1DMBar_${uid}_${ang}`, { width: 0.82, height: 0.12, depth: 0.12 }, scene);
    bar.rotation.z = ang;
    bar.material = dmMat;
    bar.parent = deathMarkNode;
    bar.isPickable = false;
  }
  deathMarkNode.setEnabled(false);

  // Stun dizzy stars halo
  const stunStarsNode = new TransformNode(`c1Stun_${uid}`, scene);
  stunStarsNode.parent = root;
  stunStarsNode.position.y = 2.15;
  const stunMat = new StandardMaterial(`c1StunMat_${uid}`, scene);
  stunMat.emissiveColor = new Color3(1.0, 0.9, 0.25);
  stunMat.disableLighting = true;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = MeshBuilder.CreatePolyhedron(`c1StunStar_${uid}_${i}`, { type: 1, size: 0.14 }, scene);
    star.position.set(Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56);
    star.material = stunMat;
    star.parent = stunStarsNode;
    star.isPickable = false;
  }
  stunStarsNode.setEnabled(false);

  // Save neutral rest rotations of articulated parts so animations always layer cleanly!
  const restL = rig.leftArm.rotation.clone();
  const restR = rig.rightArm.rotation.clone();
  const restLF = rig.leftForearm?.rotation.clone() ?? Vector3.Zero();
  const restRF = rig.rightForearm?.rotation.clone() ?? Vector3.Zero();
  const restLL = rig.leftLeg.rotation.clone();
  const restRL = rig.rightLeg.rotation.clone();
  const restTorso = rig.torsoNode.rotation.clone();

  let currentAnim: UnitAnimState = 'idle';
  let animPhase = Math.random() * Math.PI * 2;
  let animSpeed = 1.0;
  let actionTimer = 0;
  let isFlashing = false;
  let isChilled = false;
  let isRagnarok = false;
  let isStunned = false;
  let isDead = false;
  let corpseSinkT = 0;
  let currentStar: 1 | 2 | 3 = 1;
  let starScale = 0.72;
  let bossScaleMult = 1.0;
  let dizzyPhase = 0;
  let auraPhase = 0;
  const corpseFallSide = uid.charCodeAt(uid.length - 1) % 2 === 0 ? 1 : -1;

  let starEvoNode: TransformNode | null = null;
  let starOrbitNode: TransformNode | null = null;

  let growthScaleMult = 1.0;
  const applyCurrentScale = () => {
    const total = rig.baseScale * starScale * bossScaleMult * growthScaleMult * (isRagnarok ? 1.24 : 1.0);
    if (isDead) {
      // Gentle ground-blend flatten (keeps face & silhouette natural while lying flat!)
      modelRoot.scaling.set(total, total * (1 - 0.16 * corpseSinkT), total);
    } else {
      modelRoot.scaling.setAll(total);
    }
    stunStarsNode.position.y = (rig.headHeight + 0.25) * total;
  };
  applyCurrentScale();

  const refreshTint = () => {
    for (const [mat, baseEm] of originalEmissives.entries()) {
      if (isFlashing) {
        mat.emissiveColor = new Color3(0.32, 0.38, 0.48);
      } else if (isRagnarok) {
        mat.emissiveColor = baseEm.add(new Color3(0.36, 0.14, 0.04));
      } else if (isChilled) {
        mat.emissiveColor = baseEm.add(new Color3(0.05, 0.2, 0.38));
      } else if (currentStar === 3) {
        mat.emissiveColor = baseEm.add(new Color3(0.08, 0.05, 0.0));
      } else {
        mat.emissiveColor = baseEm.clone();
      }
    }
  };

  const disposeStarEvo = () => {
    if (starEvoNode) {
      starEvoNode.dispose(false, true);
      starEvoNode = null;
      starOrbitNode = null;
    }
  };

  const setStarVisual = (star: 1 | 2 | 3, _role: HeroRole = 'warrior', _cost = 1) => {
    currentStar = star;
    starScale = star === 1 ? 0.72 : star === 2 ? 0.85 : 1.04;
    applyCurrentScale();
    disposeStarEvo();

    if (star === 3) {
      // 3★ Ascended Legendary Evolution: clean floating golden crown only (NO orbiting star orbs or permanent floor circles!)
      starEvoNode = new TransformNode(`c1Star3_${uid}`, scene);
      starEvoNode.parent = root;

      const goldMat = new StandardMaterial(`c1S3G_${uid}`, scene);
      goldMat.emissiveColor = new Color3(1.0, 0.8, 0.22);
      goldMat.disableLighting = true;

      const crown = MeshBuilder.CreateTorus(`c1S3Crown_${uid}`, { diameter: 0.88, thickness: 0.065, tessellation: 22 }, scene);
      crown.position.y = (rig.headHeight + 0.26) * rig.baseScale * starScale;
      crown.material = goldMat;
      crown.parent = starEvoNode;
      crown.isPickable = false;
    }
    refreshTint();
  };

  const playAnim = (state: UnitAnimState, speedRatio = 1.0, forceRestart = false) => {
    if (currentAnim === state && !forceRestart) {
      animSpeed = speedRatio;
      return;
    }
    currentAnim = state;
    animSpeed = speedRatio;
    if (state === 'attack' || state === 'cast') {
      actionTimer = 0;
    }
  };

  let isGoldenStasis = false;
  let isGhostStealth = false;

  const updateVisualEffects = (dt: number) => {
    auraPhase += dt;
    if (stasisAuraNode.isEnabled()) {
      stasisOuterRing.rotation.y += dt * 3.8;
      stasisOuterRing.position.y = 0.22 + Math.sin(auraPhase * 4.2) * 0.14;
    }
    // Frozen solid-gold statue during Zhonya's Paradox 3s stasis!
    if (isGoldenStasis) return;
    animPhase += dt * Math.max(0.5, animSpeed);

    if (isDead) {
      if (corpseSinkT < 1) {
        corpseSinkT = Math.min(1, corpseSinkT + dt * 2.5);
        const ease = 1 - Math.pow(1 - corpseSinkT, 3);
        // Natural dramatic collapse backward onto the battlefield floor with relaxed splayed limbs!
        modelRoot.rotation.x = -Math.PI * 0.48 * ease;
        modelRoot.rotation.z = corpseFallSide * 0.14 * ease;
        modelRoot.position.y = 0.2 * ease;
        rig.bodyGroup.position.y = rig.baseHoverY * (1 - ease);
        rig.bodyGroup.rotation.y = 0;
        rig.torsoNode.rotation.set(restTorso.x * (1 - ease), 0, corpseFallSide * 0.08 * ease);
        rig.headNode.rotation.set(0.16 * ease, corpseFallSide * 0.18 * ease, corpseFallSide * 0.34 * ease);
        rig.leftArm.rotation.set(
          restL.x * (1 - ease) + 0.18 * ease,
          0,
          restL.z * (1 - ease) - 0.62 * ease,
        );
        rig.rightArm.rotation.set(
          restR.x * (1 - ease) + 0.18 * ease,
          0,
          restR.z * (1 - ease) + 0.62 * ease,
        );
        rig.leftLeg.rotation.set(restLL.x * (1 - ease) + 0.08 * ease, 0, -0.16 * ease);
        rig.rightLeg.rotation.set(restRL.x * (1 - ease) + 0.12 * ease, 0, 0.18 * ease);
        if (rig.wingLeft && rig.wingRight) {
          rig.wingLeft.rotation.y = 0.65 * ease;
          rig.wingRight.rotation.y = -0.65 * ease;
        }
        if (rig.capeNode) rig.capeNode.rotation.x = 0.04;
        applyCurrentScale();
      }
      return;
    }

    // Secondary prop motion (wings, orbiting blades/fireballs, cape, tentacles, tail)
    if (rig.wingLeft && rig.wingRight) {
      const flapFreq = currentAnim === 'cast' ? 11.5 : currentAnim === 'move' ? 7.5 : 4.2;
      const flapAmp = currentAnim === 'cast' ? 0.42 : 0.24;
      const w = Math.sin(auraPhase * flapFreq) * flapAmp;
      rig.wingLeft.rotation.y = 0.28 + w;
      rig.wingRight.rotation.y = -0.28 - w;
    }
    if (rig.orbitNode) {
      rig.orbitNode.rotation.y += dt * (currentAnim === 'cast' || currentAnim === 'attack' ? 5.2 : 1.75);
    }
    if (rig.capeNode) {
      const wind = currentAnim === 'move' ? 0.34 : currentAnim === 'cast' ? 0.42 : 0.08;
      rig.capeNode.rotation.x = wind + Math.sin(auraPhase * (currentAnim === 'move' ? 8.5 : 2.8)) * 0.1;
    }
    if (rig.tailNode) {
      rig.tailNode.rotation.y = Math.sin(auraPhase * (currentAnim === 'move' ? 11 : 4.2)) * 0.38;
    }
    if (rig.tentacles) {
      rig.tentacles.forEach((t, idx) => {
        t.rotation.z = Math.sin(auraPhase * 3.2 + idx * 1.9) * 0.22;
        t.rotation.x = Math.cos(auraPhase * 2.5 + idx * 1.4) * 0.18;
      });
    }
    if (rig.floatProps) {
      rig.floatProps.forEach((fp, idx) => {
        fp.position.y += Math.sin(auraPhase * 3.8 + idx * 1.5) * dt * 0.12;
        fp.rotation.y += dt * 1.8;
      });
    }

    if (deathMarkNode.isEnabled()) deathMarkNode.rotation.y += dt * 4.5;
    if (starOrbitNode) {
      starOrbitNode.rotation.y += dt * (currentStar === 3 ? 2.6 : 1.5);
    }

    // Core skeletal animation state machine
    if (isStunned) {
      dizzyPhase += dt;
      stunStarsNode.rotation.y += dt * 6.2;
      modelRoot.rotation.z = Math.sin(dizzyPhase * 9.5) * 0.15;
      modelRoot.rotation.x = 0.14 + Math.cos(dizzyPhase * 7.0) * 0.06;
      return;
    }

    // Reset root lean/spin cleanly when not spinning
    if (currentAnim !== 'spin') {
      rig.bodyGroup.rotation.y = 0;
    }

    if (currentAnim === 'spin') {
      rig.bodyGroup.rotation.y += dt * 15.5;
      rig.bodyGroup.position.y = rig.baseHoverY + 0.08;
      rig.leftArm.rotation.set(0, 0, -1.15);
      rig.rightArm.rotation.set(0, 0, 1.15);
      rig.torsoNode.rotation.set(0.15, 0, 0);
    } else if (currentAnim === 'move') {
      const f = rig.motionStyle === 'feral' ? 12.5 : rig.motionStyle === 'colossus' ? 7.2 : 10.2;
      const swing = Math.sin(animPhase * f);
      if (rig.motionStyle === 'levitating') {
        rig.bodyGroup.position.y = rig.baseHoverY + Math.sin(auraPhase * 4.2) * 0.12;
        rig.torsoNode.rotation.set(restTorso.x + 0.24, 0, 0);
        rig.leftLeg.rotation.set(restLL.x + 0.22, 0, 0);
        rig.rightLeg.rotation.set(restRL.x + 0.34, 0, 0);
        rig.leftArm.rotation.set(restL.x + 0.35, restL.y, restL.z);
        rig.rightArm.rotation.set(restR.x + 0.35, restR.y, restR.z);
      } else {
        rig.bodyGroup.position.y = rig.baseHoverY + Math.abs(swing) * 0.11;
        rig.torsoNode.rotation.set(restTorso.x + 0.14, swing * 0.1, 0);
        rig.leftLeg.rotation.set(restLL.x + swing * 0.62, 0, 0);
        rig.rightLeg.rotation.set(restRL.x - swing * 0.62, 0, 0);
        rig.leftArm.rotation.set(restL.x - swing * 0.52, restL.y, restL.z);
        rig.rightArm.rotation.set(restR.x + swing * 0.52, restR.y, restR.z);
      }
    } else if (currentAnim === 'attack') {
      actionTimer += dt * Math.max(0.8, animSpeed);
      const t = Math.min(1, actionTimer / 0.42);
      // Fast windup (0..0.32) -> explosive strike (0.32..0.62) -> recovery
      const strike = t < 0.32 ? -Math.sin((t / 0.32) * Math.PI * 0.5) * 0.85 : Math.sin(((t - 0.32) / 0.68) * Math.PI) * 1.45;
      rig.bodyGroup.position.y = rig.baseHoverY + (t > 0.3 && t < 0.65 ? 0.1 : 0);
      rig.torsoNode.rotation.set(restTorso.x + strike * 0.22, -strike * 0.28, 0);
      rig.rightArm.rotation.set(restR.x - 1.15 * strike, restR.y, restR.z);
      rig.leftArm.rotation.set(restL.x + 0.38 * strike, restL.y, restL.z);
      if (rig.rightForearm) rig.rightForearm.rotation.x = restRF.x - Math.max(0, strike) * 0.35;
      if (rig.leftForearm) rig.leftForearm.rotation.x = restLF.x;
      rig.leftLeg.rotation.set(restLL.x - 0.18 * strike, 0, 0);
      rig.rightLeg.rotation.set(restRL.x + 0.18 * strike, 0, 0);
    } else if (currentAnim === 'cast') {
      actionTimer += dt * Math.max(0.8, animSpeed);
      const wave = Math.sin(Math.min(1, actionTimer / 0.55) * Math.PI);
      rig.bodyGroup.position.y = rig.baseHoverY + wave * (rig.motionStyle === 'levitating' ? 0.36 : 0.2);
      rig.torsoNode.rotation.set(restTorso.x - wave * 0.22, 0, 0);
      rig.leftArm.rotation.set(restL.x - wave * 1.35, restL.y, restL.z - wave * 0.35);
      rig.rightArm.rotation.set(restR.x - wave * 1.45, restR.y, restR.z + wave * 0.35);
      rig.headNode.rotation.x = -wave * 0.18;
    } else if (currentAnim === 'victory') {
      // Per-Champion Signature Victory Choreography (authentic TFT/星穹弈境 distinct dances & taunts!)
      let keyHash = 0;
      for (let i = 0; i < modelKey.length; i++) keyHash = (keyHash * 31 + modelKey.charCodeAt(i)) | 0;
      const tempo = 0.92 + (Math.abs(keyHash) % 17) * 0.014;
      const t = auraPhase * tempo;

      // Map every champion to a distinct, lore-accurate celebration archetype
      const style =
        modelKey === 'garen' || modelKey === 'jarvan' || modelKey === 'xinzhao' || modelKey === 'jayce'
          ? 'salute_raise'
          : modelKey === 'yasuo' || modelKey === 'irelia' || modelKey === 'katarina' || modelKey === 'riven' || modelKey === 'samira' || modelKey === 'akali'
            ? 'whirlwind_flourish'
            : modelKey === 'darius' || modelKey === 'sett' || modelKey === 'tank' || modelKey === 'braum' || modelKey === 'vi' || modelKey === 'olaf' || modelKey === 'illaoi' || modelKey === 'warwick'
              ? 'flex_boast'
              : modelKey === 'ahri' || modelKey === 'lux' || modelKey === 'soraka' || modelKey === 'sona' || modelKey === 'lulu' || modelKey === 'syndra'
                ? 'twirl_charm'
                : modelKey === 'veigar' || modelKey === 'aurelion_sol' || modelKey === 'swain' || modelKey === 'lissandra' || modelKey === 'mordekaiser' || modelKey === 'morgana' || modelKey === 'brand'
                  ? 'villain_levitate'
                  : modelKey === 'fizz' || modelKey === 'ekko' || modelKey === 'leesin' || modelKey === 'pyke' || modelKey === 'kayn' || modelKey === 'zed'
                    ? 'acrobat_flip'
                    : modelKey === 'teemo' || modelKey === 'tristana' || modelKey === 'poppy' || modelKey === 'kled' || modelKey === 'nunu'
                      ? 'yordle_boogie'
                      : modelKey === 'ashe' || modelKey === 'vayne' || modelKey === 'varus' || modelKey === 'aphelios' || modelKey === 'jhin' || modelKey === 'kaisa'
                        ? 'marksman_bow'
                        : modelKey === 'jinx' || modelKey === 'annie' || modelKey === 'urgot'
                          ? 'chaos_hop'
                          : modelKey === 'azir' || modelKey === 'nasus' || modelKey === 'kayle' || modelKey === 'belveth' || modelKey === 'aatrox' || modelKey === 'sylas'
                            ? 'ascended_radiance'
                            : 'zen_bow';

      const accent = ((Math.abs(keyHash) % 5) - 2) * 0.08;
      if (style === 'salute_raise') {
        // Proud weapon-to-sky salute + rhythmic heroic chest-pump
        const pump = Math.max(0, Math.sin(t * 4.2));
        rig.bodyGroup.position.y = rig.baseHoverY + pump * 0.14;
        rig.torsoNode.rotation.set(restTorso.x - 0.14 - pump * 0.08, Math.sin(t * 2.1) * 0.14, 0);
        rig.rightArm.rotation.set(restR.x - 2.35 - pump * 0.25, restR.y + accent, restR.z + 0.12);
        rig.leftArm.rotation.set(restL.x - 0.65, restL.y - 0.4, restL.z - 0.35);
        rig.headNode.rotation.set(-0.18, Math.sin(t * 2.1) * 0.16, 0);
        rig.leftLeg.rotation.set(restLL.x - 0.14, 0, -0.08);
        rig.rightLeg.rotation.set(restRL.x + 0.14, 0, 0.08);
      } else if (style === 'whirlwind_flourish') {
        // Stylish 360° blade spin + dramatic flourish pause
        const cyc = (t * 0.85) % 1.0;
        const spin = cyc < 0.55 ? (cyc / 0.55) * Math.PI * 2 : Math.PI * 2;
        const lift = cyc < 0.55 ? Math.sin((cyc / 0.55) * Math.PI) * 0.42 : 0;
        rig.bodyGroup.position.y = rig.baseHoverY + lift;
        rig.torsoNode.rotation.set(restTorso.x + 0.12, spin + accent, 0);
        rig.rightArm.rotation.set(restR.x - 1.25, restR.y, restR.z + 0.95);
        rig.leftArm.rotation.set(restL.x - 0.85, restL.y, restL.z - 0.85);
        rig.headNode.rotation.set(-0.08, Math.sin(t * 3.5) * 0.2, 0);
        rig.leftLeg.rotation.set(restLL.x + Math.sin(t * 6) * 0.2, 0, 0);
        rig.rightLeg.rotation.set(restRL.x - Math.sin(t * 6) * 0.2, 0, 0);
      } else if (style === 'flex_boast') {
        // Heavy champion double-bicep flex + boastful torso rock
        const flex = Math.sin(t * 5.2);
        rig.bodyGroup.position.y = rig.baseHoverY + Math.abs(flex) * 0.12;
        rig.torsoNode.rotation.set(restTorso.x - 0.16, flex * 0.24, flex * 0.12);
        rig.leftArm.rotation.set(restL.x - 1.35, restL.y + 0.35, restL.z - 0.95 - flex * 0.15);
        rig.rightArm.rotation.set(restR.x - 1.35, restR.y - 0.35, restR.z + 0.95 + flex * 0.15);
        if (rig.leftForearm) rig.leftForearm.rotation.x = restLF.x - 1.15;
        if (rig.rightForearm) rig.rightForearm.rotation.x = restRF.x - 1.15;
        rig.headNode.rotation.set(-0.15, -flex * 0.22, flex * 0.1);
        rig.leftLeg.rotation.set(restLL.x, 0, -0.14);
        rig.rightLeg.rotation.set(restRL.x, 0, 0.14);
      } else if (style === 'twirl_charm') {
        // Graceful magical pirouette + arms sweeping open + playful head tilt
        const sway = Math.sin(t * 3.4);
        rig.bodyGroup.position.y = rig.baseHoverY + 0.14 + Math.abs(Math.sin(t * 3.4)) * 0.18;
        rig.torsoNode.rotation.set(restTorso.x - 0.06, t * 2.4, sway * 0.14);
        rig.leftArm.rotation.set(restL.x - 1.2 + sway * 0.35, restL.y, restL.z - 0.85);
        rig.rightArm.rotation.set(restR.x - 1.2 - sway * 0.35, restR.y, restR.z + 0.85);
        rig.headNode.rotation.set(-0.08, sway * 0.25, sway * 0.22);
        rig.leftLeg.rotation.set(restLL.x + 0.22, 0, 0);
        rig.rightLeg.rotation.set(restRL.x - 0.15, 0, 0);
      } else if (style === 'villain_levitate') {
        // Ominous floating hover + arms wide + maniacal laugh chest heave
        const laugh = Math.sin(t * 11.5);
        rig.bodyGroup.position.y = rig.baseHoverY + 0.42 + Math.sin(t * 3.0) * 0.14;
        rig.torsoNode.rotation.set(restTorso.x - 0.24 + laugh * 0.08, Math.sin(t * 1.8) * 0.15, 0);
        rig.leftArm.rotation.set(restL.x - 1.65, restL.y, restL.z - 0.72 + laugh * 0.12);
        rig.rightArm.rotation.set(restR.x - 1.65, restR.y, restR.z + 0.72 - laugh * 0.12);
        rig.headNode.rotation.set(-0.32 + laugh * 0.14, 0, laugh * 0.08);
        rig.leftLeg.rotation.set(restLL.x + 0.28, 0, 0);
        rig.rightLeg.rotation.set(restRL.x + 0.42, 0, 0);
      } else if (style === 'acrobat_flip') {
        // Agile airborne somersault / martial spin-kick + superhero crouch
        const cyc = (t * 0.95) % 1.0;
        const flip = cyc < 0.58 ? (cyc / 0.58) * Math.PI * 2 : 0;
        const jump = cyc < 0.58 ? Math.sin((cyc / 0.58) * Math.PI) * 0.78 : 0;
        rig.bodyGroup.position.y = rig.baseHoverY + jump;
        rig.torsoNode.rotation.set(restTorso.x + flip, accent, 0);
        rig.leftArm.rotation.set(restL.x - 1.1, restL.y, restL.z - 0.6);
        rig.rightArm.rotation.set(restR.x - 1.4, restR.y, restR.z + 0.6);
        rig.leftLeg.rotation.set(restLL.x + (cyc < 0.58 ? -0.65 : 0.2), 0, 0);
        rig.rightLeg.rotation.set(restRL.x + (cyc < 0.58 ? 0.55 : -0.15), 0, 0);
      } else if (style === 'yordle_boogie') {
        // Cheeky side-to-side yordle wiggle + alternating arm bounce
        const wig = Math.sin(t * 7.5);
        const hop = Math.abs(Math.sin(t * 7.5));
        rig.bodyGroup.position.y = rig.baseHoverY + hop * 0.28;
        rig.torsoNode.rotation.set(restTorso.x, wig * 0.32, wig * 0.24);
        rig.leftArm.rotation.set(restL.x - 1.3 + wig * 0.55, restL.y, restL.z - 0.45);
        rig.rightArm.rotation.set(restR.x - 1.3 - wig * 0.55, restR.y, restR.z + 0.45);
        rig.headNode.rotation.set(0, -wig * 0.28, wig * 0.26);
        rig.leftLeg.rotation.set(restLL.x + wig * 0.35, 0, 0);
        rig.rightLeg.rotation.set(restRL.x - wig * 0.35, 0, 0);
      } else if (style === 'marksman_bow') {
        // Theatrical marksman bow + poised skyward aim
        const phase = Math.sin(t * 2.8);
        rig.bodyGroup.position.y = rig.baseHoverY + Math.max(0, phase) * 0.1;
        rig.torsoNode.rotation.set(restTorso.x + (phase < 0 ? -phase * 0.42 : -0.08), phase * 0.25, 0);
        rig.rightArm.rotation.set(restR.x - 1.75 - Math.max(0, phase) * 0.4, restR.y, restR.z + 0.25);
        rig.leftArm.rotation.set(restL.x - 0.5, restL.y + 0.35, restL.z - 0.4);
        rig.headNode.rotation.set(phase < 0 ? 0.25 : -0.15, phase * 0.2, 0);
        rig.leftLeg.rotation.set(restLL.x - 0.18, 0, 0);
        rig.rightLeg.rotation.set(restRL.x + 0.18, 0, 0);
      } else if (style === 'chaos_hop') {
        // Hyperactive criss-cross hop + wild double arm wave
        const hop = Math.abs(Math.sin(t * 9.2));
        const zig = Math.sin(t * 4.6);
        rig.bodyGroup.position.y = rig.baseHoverY + hop * 0.46;
        rig.torsoNode.rotation.set(restTorso.x + zig * 0.16, zig * 0.42, -zig * 0.18);
        rig.leftArm.rotation.set(restL.x - 2.1 + zig * 0.45, restL.y, restL.z - 0.55);
        rig.rightArm.rotation.set(restR.x - 2.1 - zig * 0.45, restR.y, restR.z + 0.55);
        rig.headNode.rotation.set(-0.15, zig * 0.38, -zig * 0.22);
        rig.leftLeg.rotation.set(restLL.x + hop * 0.45, 0, -0.18);
        rig.rightLeg.rotation.set(restRL.x + hop * 0.45, 0, 0.18);
      } else if (style === 'ascended_radiance') {
        // Imperial divine ascension hover + sweeping majestic arms
        const floatY = 0.38 + Math.sin(t * 2.6) * 0.14;
        const breath = Math.sin(t * 2.6);
        rig.bodyGroup.position.y = rig.baseHoverY + floatY;
        rig.torsoNode.rotation.set(restTorso.x - 0.18, Math.sin(t * 1.4) * 0.22, 0);
        rig.leftArm.rotation.set(restL.x - 1.15, restL.y, restL.z - 1.05 - breath * 0.18);
        rig.rightArm.rotation.set(restR.x - 1.15, restR.y, restR.z + 1.05 + breath * 0.18);
        rig.headNode.rotation.set(-0.22 + breath * 0.08, 0, 0);
        rig.leftLeg.rotation.set(restLL.x + 0.18, 0, 0);
        rig.rightLeg.rotation.set(restRL.x + 0.32, 0, 0);
      } else {
        // Calm meditative martial bow + steady nod
        const bow = Math.max(0, Math.sin(t * 2.6));
        rig.bodyGroup.position.y = rig.baseHoverY + (1 - bow) * 0.06;
        rig.torsoNode.rotation.set(restTorso.x + bow * 0.44, accent, 0);
        rig.leftArm.rotation.set(restL.x - 0.85, restL.y + 0.55, restL.z + 0.32);
        rig.rightArm.rotation.set(restR.x - 0.85, restR.y - 0.55, restR.z - 0.32);
        rig.headNode.rotation.set(bow * 0.25, 0, 0);
        rig.leftLeg.rotation.set(restLL.x, 0, 0);
        rig.rightLeg.rotation.set(restRL.x, 0, 0);
      }
    } else {
      // Heroic alive breathing idle stance
      const b = Math.sin(auraPhase * (rig.motionStyle === 'levitating' ? 3.2 : 2.5));
      rig.bodyGroup.position.y = rig.baseHoverY + b * (rig.motionStyle === 'levitating' ? 0.12 : 0.032);
      rig.torsoNode.rotation.set(restTorso.x + b * 0.035, Math.sin(auraPhase * 1.2) * 0.04, 0);
      rig.headNode.rotation.set(b * 0.03, Math.sin(auraPhase * 1.1) * 0.06, 0);
      rig.leftArm.rotation.set(restL.x + b * 0.05, restL.y, restL.z);
      rig.rightArm.rotation.set(restR.x - b * 0.05, restR.y, restR.z);
      if (rig.leftForearm) rig.leftForearm.rotation.copyFrom(restLF);
      if (rig.rightForearm) rig.rightForearm.rotation.copyFrom(restRF);
      rig.leftLeg.rotation.copyFrom(restLL);
      rig.rightLeg.rotation.copyFrom(restRL);
    }
  };

  const setGoldenStasis = (active: boolean) => {
    if (isGoldenStasis === active) return;
    isGoldenStasis = active;
    modelRoot.setEnabled(true);
    stasisAuraNode.setEnabled(active);
    if (active) {
      for (const m of ctx.pbrMats) {
        m.albedoColor = new Color3(1.0, 0.84, 0.24);
        m.emissiveColor = new Color3(0.55, 0.36, 0.05);
        m.metallic = 0.94;
        m.roughness = 0.16;
      }
      for (const m of ctx.stdMats) {
        m.diffuseColor = new Color3(1.0, 0.86, 0.28);
        m.emissiveColor = new Color3(0.65, 0.44, 0.06);
      }
      for (const mesh of ctx.meshes) {
        mesh.visibility = 1.0;
      }
    } else {
      for (const [m, origAlb] of originalAlbedos.entries()) {
        m.albedoColor.copyFrom(origAlb);
        m.metallic = originalMetallics.get(m) ?? 0.18;
        m.roughness = originalRoughnesses.get(m) ?? 0.55;
      }
      for (const [m, origDiff] of originalStdDiffuses.entries()) {
        m.diffuseColor.copyFrom(origDiff);
        m.emissiveColor.copyFrom(originalStdEmissives.get(m) ?? Color3.Black());
      }
      if (!isDead) {
        for (const mesh of ctx.meshes) {
          mesh.visibility = isGhostStealth ? 0.34 : 1.0;
        }
        refreshTint();
      }
    }
  };

  // === DEMON ASCENSION WING TRANSFORM RIG (Swain / Demon Form — hidden until skill cast, reverts cleanly on expiry!) ===
  const demonFormGroup = new TransformNode(`bespokeDemonForm_${uid}`, scene);
  demonFormGroup.parent = modelRoot;
  demonFormGroup.position.set(0, 1.05, -0.14);
  demonFormGroup.setEnabled(false);

  const demonWingMat = new StandardMaterial(`bespokeDemonWingMat_${uid}`, scene);
  demonWingMat.diffuseColor = new Color3(0.28, 0.03, 0.07);
  demonWingMat.emissiveColor = new Color3(0.88, 0.14, 0.18);
  demonWingMat.backFaceCulling = false;

  const demonCoreMat = new StandardMaterial(`bespokeDemonCoreMat_${uid}`, scene);
  demonCoreMat.diffuseColor = new Color3(1.0, 0.25, 0.12);
  demonCoreMat.emissiveColor = new Color3(1.0, 0.34, 0.16);
  demonCoreMat.disableLighting = true;

  for (const side of [-1, 1]) {
    // Sweeping upper crimson-obsidian demon wing blade
    const wingUpper = MeshBuilder.CreateBox(
      `bespokeDemonWingU_${side}_${uid}`,
      { width: 0.14, height: 1.55, depth: 0.72 },
      scene,
    );
    wingUpper.position.set(side * 0.78, 0.56, -0.16);
    wingUpper.rotation.set(0.18, side * -0.38, side * 0.62);
    wingUpper.material = demonWingMat;
    wingUpper.parent = demonFormGroup;
    wingUpper.isPickable = false;

    // Fanned lower secondary wing pinion
    const wingLower = MeshBuilder.CreateBox(
      `bespokeDemonWingL_${side}_${uid}`,
      { width: 0.12, height: 1.12, depth: 0.52 },
      scene,
    );
    wingLower.position.set(side * 0.96, 0.04, -0.26);
    wingLower.rotation.set(0.24, side * -0.45, side * 1.02);
    wingLower.material = demonWingMat;
    wingLower.parent = demonFormGroup;
    wingLower.isPickable = false;

    // Glowing molten-crimson wingtip claw spine
    const wingSpine = MeshBuilder.CreateCylinder(
      `bespokeDemonSpine_${side}_${uid}`,
      { diameterTop: 0.02, diameterBottom: 0.16, height: 1.05, tessellation: 5 },
      scene,
    );
    wingSpine.position.set(side * 1.18, 1.05, -0.2);
    wingSpine.rotation.set(0.14, side * -0.35, side * -0.68);
    wingSpine.material = demonCoreMat;
    wingSpine.parent = demonFormGroup;
    wingSpine.isPickable = false;
  }

  // Floating crimson demonic halo ring behind shoulders
  const demonHalo = MeshBuilder.CreateTorus(
    `bespokeDemonHalo_${uid}`,
    { diameter: 1.38, thickness: 0.07, tessellation: 22 },
    scene,
  );
  demonHalo.position.set(0, 0.88, -0.38);
  demonHalo.rotation.x = Math.PI * 0.5;
  demonHalo.material = demonCoreMat;
  demonHalo.parent = demonFormGroup;
  demonHalo.isPickable = false;

  const setDemonForm = (active: boolean) => {
    demonFormGroup.setEnabled(active && !isDead);
    growthScaleMult = active ? 1.24 : 1.0;
    applyCurrentScale();
    if (active && !isDead) {
      for (const mat of ctx.pbrMats) {
        mat.emissiveColor = new Color3(0.42, 0.06, 0.08);
      }
    } else if (!isDead) {
      refreshTint();
    }
  };

  const setDeadVisual = (dead: boolean) => {
    isDead = dead;
    baseRing.isVisible = false;
    baseRing.isPickable = false;
    pickCollider.isPickable = !dead;
    if (dead && isGoldenStasis) {
      setGoldenStasis(false);
    }
    if (starEvoNode) starEvoNode.setEnabled(!dead);
    if (dead) {
      corpseSinkT = 0;
      selectRing.isVisible = false;
      shieldBubble.isVisible = false;
      demonFormGroup.setEnabled(false);
      ragRing.isVisible = false;
      deathMarkNode.setEnabled(false);
      stunStarsNode.setEnabled(false);
      modelRoot.setEnabled(true);
      modelRoot.rotation.set(0, 0, 0);
      isFlashing = false;
      isChilled = false;
      isRagnarok = false;
      isStunned = false;
      const corpseSlate = new Color3(0.17, 0.2, 0.26);
      for (const [mat, origAlb] of originalAlbedos.entries()) {
        mat.albedoColor = Color3.Lerp(origAlb, corpseSlate, 0.74);
        mat.emissiveColor = Color3.Black();
      }
      for (const m of ctx.meshes) {
        m.visibility = 0.46;
        m.isPickable = false;
        shadowGenerator.removeShadowCaster(m);
      }
    } else {
      corpseSinkT = 0;
      modelRoot.position.y = 0;
      modelRoot.rotation.set(0, 0, 0);
      rig.bodyGroup.position.y = rig.baseHoverY;
      rig.torsoNode.rotation.copyFrom(restTorso);
      rig.headNode.rotation.set(0, 0, 0);
      rig.leftArm.rotation.copyFrom(restL);
      rig.rightArm.rotation.copyFrom(restR);
      rig.leftLeg.rotation.copyFrom(restLL);
      rig.rightLeg.rotation.copyFrom(restRL);
      applyCurrentScale();
      for (const [mat, origAlb] of originalAlbedos.entries()) {
        mat.albedoColor.copyFrom(origAlb);
      }
      for (const m of ctx.meshes) {
        m.visibility = 1.0;
        m.isPickable = true;
        shadowGenerator.addShadowCaster(m);
      }
      refreshTint();
    }
  };

  return {
    root,
    modelRoot,
    sourceLabel: `精雕专属 3D 英雄 (${rig.label})`,
    playAnim,
    setHitFlash: (active) => {
      isFlashing = active;
      refreshTint();
    },
    setChilled: (chilled) => {
      isChilled = chilled;
      refreshTint();
    },
    setShielded: (shielded) => {
      shieldBubble.isVisible = shielded;
    },
    setDemonForm,
    setRagnarok: (active) => {
      if (isRagnarok === active) return;
      isRagnarok = active;
      applyCurrentScale();
      ragRing.isVisible = active;
      refreshTint();
    },
    setStarVisual,
    setBossVisual: (bossScale) => {
      bossScaleMult = Math.max(1.0, bossScale);
      applyCurrentScale();
    },
    setGrowthScale: (mult: number) => {
      growthScaleMult = Math.max(0.7, Math.min(1.85, mult));
      applyCurrentScale();
    },
    setDeathMarked: (marked) => {
      deathMarkNode.setEnabled(marked);
    },
    setStunnedVisual: (stunned) => {
      if (isStunned === stunned) return;
      isStunned = stunned;
      stunStarsNode.setEnabled(stunned);
      if (!stunned) {
        modelRoot.rotation.set(0, 0, 0);
        dizzyPhase = 0;
      }
    },
    updateVisualEffects,
    setUntargetableGhost: (ghost) => {
      if (isGhostStealth === ghost) return;
      isGhostStealth = ghost;
      // Sleek translucent shadow veil so Edge of Night / Zed shadow dash never makes the hero vanish!
      modelRoot.setEnabled(true);
      if (!isGoldenStasis && !isDead) {
        for (const m of ctx.meshes) {
          m.visibility = ghost ? 0.34 : 1.0;
        }
        if (ghost) {
          for (const m of ctx.pbrMats) {
            m.emissiveColor = new Color3(0.32, 0.16, 0.52);
          }
        } else {
          refreshTint();
        }
      }
    },
    setGoldenStasis,
    setDeadVisual,
    setCorpseFade: (alpha) => {
      const clamped = Math.max(0, Math.min(1, alpha));
      for (const m of ctx.meshes) {
        m.visibility = clamped;
      }
    },
    setSelected: (selected) => {
      const show = Boolean(selected) && !isDead;
      baseRing.isVisible = show;
      selectRing.isVisible = show;
    },
    getHeadWorldPosition: () => {
      const p = root.parent ? root.getAbsolutePosition() : root.position;
      const scaleBoost = rig.baseScale * starScale * bossScaleMult * growthScaleMult * (isRagnarok ? 1.24 : 1.0);
      return new Vector3(p.x, p.y + (rig.headHeight + 0.35) * scaleBoost, p.z);
    },
    getMuzzleWorldPosition: () => {
      const p = root.position;
      const fx = Math.sin(root.rotation.y);
      const fz = Math.cos(root.rotation.y);
      const s = rig.baseScale * starScale * bossScaleMult;
      return new Vector3(
        p.x + fx * rig.muzzleOffset.z * s,
        p.y + rig.muzzleOffset.y * s,
        p.z + fz * rig.muzzleOffset.z * s,
      );
    },
    dispose: () => {
      for (const m of ctx.meshes) {
        shadowGenerator.removeShadowCaster(m);
      }
      disposeStarEvo();
      baseRing.dispose();
      baseRingMat.dispose();
      pickCollider.dispose();
      stasisAuraNode.dispose(false, true);
      stasisRingMat.dispose();
      stasisShellMat.dispose();
      selectRing.dispose();
      selMat.dispose();
      shieldBubble.dispose();
      shieldMat.dispose();
      demonFormGroup.dispose(false, true);
      demonWingMat.dispose();
      demonCoreMat.dispose();
      ragRing.dispose();
      ragMat.dispose();
      deathMarkNode.dispose(false, true);
      stunStarsNode.dispose(false, true);
      for (const m of ctx.pbrMats) m.dispose();
      for (const m of ctx.stdMats) m.dispose();
      root.dispose(false, true);
    },
  };
}
