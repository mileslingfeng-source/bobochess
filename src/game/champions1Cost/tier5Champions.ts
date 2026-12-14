import { MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  buildArticulatedArm,
  buildArticulatedLeg,
  buildFlowingCape,
  buildHeroicPolearm,
  buildHeroicSword,
  buildSculptedHead,
  buildSculptedTorso,
  buildTaperedCurve,
  type BespokeChampionRig,
  type SculptContext,
} from './sculptKit';

/* ═══════════════════════════════════════════════════════════════════════════
 *  ALL 9 5-COST LEGENDARY BESPOKE SCULPTED CHAMPIONS (Boss-Tier Silhouettes!)
 *  aatrox, brand, aurelion_sol, mordekaiser, leesin, urgot, kayn, sylas, belveth
 * ═══════════════════════════════════════════════════════════════════════════ */

function buildLegendaryHumanoid(
  ctx: SculptContext,
  opts: {
    prefix: string;
    torsoType: 'heroicMale' | 'muscularBrawler' | 'athleticFemale';
    armorHex: string;
    trimHex: string;
    clothHex: string;
    skinHex: string;
    eyeHex: string;
    browHex: string;
    bootHex?: string;
    pauldronScale?: number;
    fierceBrows?: boolean;
    maskCovered?: boolean;
    cape?: boolean;
    emissiveHex?: string;
    textureKind?: 'armor' | 'cloth' | 'magma' | 'fur';
  },
) {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`${opts.prefix}Body_${uid}`, scene);
  const armor = ctx.pbr(`${opts.prefix}Arm`, opts.armorHex, {
    metallic: 0.62,
    roughness: 0.3,
    emissiveHex: opts.emissiveHex,
    emissiveScale: opts.emissiveHex ? 0.32 : undefined,
    textureKind: opts.textureKind ?? 'armor',
  });
  const trim = ctx.pbr(`${opts.prefix}Trim`, opts.trimHex, { metallic: 0.88, roughness: 0.22 });
  const cloth = ctx.pbr(`${opts.prefix}Cloth`, opts.clothHex, {
    metallic: 0.14,
    roughness: 0.58,
    textureKind: 'cloth',
  });
  const skin = ctx.pbr(`${opts.prefix}Skin`, opts.skinHex, { metallic: 0.04, roughness: 0.58 });
  const boot = ctx.pbr(`${opts.prefix}Boot`, opts.bootHex ?? opts.armorHex, { metallic: 0.5, roughness: 0.34 });

  const isFemale = opts.torsoType === 'athleticFemale';
  const hipY = isFemale ? 0.82 : 0.8;

  const torsoNode = new TransformNode(`${opts.prefix}Torso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, hipY, 0);
  buildSculptedTorso(ctx, torsoNode, opts.torsoType, armor, cloth, trim);

  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: opts.skinHex,
    eyeHex: opts.eyeHex,
    browHex: opts.browHex,
    fierceBrows: opts.fierceBrows,
    maskCovered: opts.maskCovered,
    scale: isFemale ? 0.96 : 1.02,
  });
  headNode.position.set(0, isFemale ? 0.82 : 0.9, 0.02);

  const shX = isFemale ? 0.35 : opts.torsoType === 'muscularBrawler' ? 0.51 : 0.46;
  const shY = isFemale ? 0.64 : 0.7;
  const armLen = isFemale ? 0.34 : 0.4;
  const armThick = isFemale ? 0.135 : opts.torsoType === 'muscularBrawler' ? 0.23 : 0.195;

  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-shX, shY, 0),
    upperLen: armLen,
    foreLen: armLen * 0.94,
    thickness: armThick,
    upperMat: armor,
    foreMat: trim,
    handMat: skin,
    pauldronMat: opts.pauldronScale ? armor : undefined,
    pauldronTrimMat: opts.pauldronScale ? trim : undefined,
    pauldronScale: opts.pauldronScale,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(shX, shY, 0),
    upperLen: armLen,
    foreLen: armLen * 0.94,
    thickness: armThick,
    upperMat: armor,
    foreMat: trim,
    handMat: skin,
    pauldronMat: opts.pauldronScale ? armor : undefined,
    pauldronTrimMat: opts.pauldronScale ? trim : undefined,
    pauldronScale: opts.pauldronScale,
  });

  const legX = isFemale ? 0.14 : 0.2;
  const thighLen = isFemale ? 0.4 : 0.4;
  const shinLen = isFemale ? 0.42 : 0.42;
  const legThick = isFemale ? 0.15 : 0.22;
  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-legX, hipY, 0),
    thighLen,
    shinLen,
    thickness: legThick,
    thighMat: cloth,
    bootMat: boot,
    trimMat: trim,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(legX, hipY, 0),
    thighLen,
    shinLen,
    thickness: legThick,
    thighMat: cloth,
    bootMat: boot,
    trimMat: trim,
  });

  const capeNode = opts.cape
    ? buildFlowingCape(ctx, torsoNode, {
        attachPos: new Vector3(0, shY + 0.08, -0.22),
        topWidth: shX * 1.18,
        bottomWidth: shX * 1.72,
        length: 1.06,
        mainMat: cloth,
        trimMat: trim,
      })
    : undefined;

  return { bodyGroup, torsoNode, headNode, left, right, leftLeg, rightLeg, capeNode, armor, trim, cloth, skin };
}

/** 1. AATROX (暗裔剑魔·亚托克斯) — Crimson-obsidian Darkin warlord, twin-blade crown horns, massive swept demon wings & titanic Darkin Greatsword! */
export function buildAatroxRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildLegendaryHumanoid(ctx, {
    prefix: 'aat',
    torsoType: 'muscularBrawler',
    armorHex: '#7d1420',
    trimHex: '#1c1622',
    clothHex: '#18141c',
    skinHex: '#6e101c',
    eyeHex: '#ff2238',
    browHex: '#18141c',
    maskCovered: true,
    emissiveHex: '#4a0610',
    pauldronScale: 1.38,
  });
  const bloodCore = ctx.glow('aatGlow', '#ff2238');

  // Glowing Darkin Blood-Heart Core & Swept-Up Blade-Horns Crown!
  ctx.add(MeshBuilder.CreatePolyhedron(`aatCore_${uid}`, { type: 1, size: 0.16 }, scene), b.torsoNode, bloodCore).position.set(0, 0.56, 0.28);
  for (const s of [-1, 1] as const) {
    const horn = ctx.add(MeshBuilder.CreateBox(`aatHorn_${s}_${uid}`, { width: 0.11, height: 0.68, depth: 0.2 }, scene), b.headNode, b.armor);
    horn.position.set(s * 0.24, 0.56, -0.02);
    horn.rotation.z = -s * 0.34;
    horn.rotation.x = -0.14;
  }

  // Massive Swept-Back Darkin Demon Wings!
  const wingLeft = new TransformNode(`aatWingL_${uid}`, scene);
  wingLeft.parent = b.torsoNode;
  wingLeft.position.set(-0.26, 0.74, -0.22);
  const wingRight = new TransformNode(`aatWingR_${uid}`, scene);
  wingRight.parent = b.torsoNode;
  wingRight.position.set(0.26, 0.74, -0.22);
  for (const [side, wNode] of [[-1, wingLeft], [1, wingRight]] as const) {
    for (let f = 0; f < 3; f++) {
      const feather = ctx.add(MeshBuilder.CreateBox(`aatF_${side}_${f}_${uid}`, { width: 0.78 - f * 0.12, height: 0.24, depth: 0.055 }, scene), wNode, f === 0 ? bloodCore : b.armor);
      feather.position.set(side * (0.5 - f * 0.06), 0.36 - f * 0.24, -0.2 - f * 0.06);
      feather.rotation.z = side * (0.48 - f * 0.32);
      feather.rotation.y = -side * 0.42;
    }
  }

  // Titanic Living Darkin Greatsword with Glowing Eye in Crossguard!
  const sword = buildHeroicSword(ctx, b.right.handSocket, { bladeLength: 1.98, bladeWidth: 0.34, bladeMat: b.armor, hiltMat: b.trim, coreMat: bloodCore });
  sword.rotation.x = Math.PI * 0.44;
  ctx.add(MeshBuilder.CreateSphere(`aatSEye_${uid}`, { diameter: 0.17 }, scene), sword, bloodCore).position.set(0, 0.24, 0.07);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, wingLeft, wingRight,
    motionStyle: 'paladin', headHeight: 2.52, muzzleOffset: new Vector3(0.46, 1.5, 0.85), baseHoverY: 0, baseScale: 1.22, label: '暗裔剑魔·亚托克斯',
  };
}

/** 2. BRAND (复仇焰魂·布兰德) — Charred volcanic magma body, multi-spire blazing flame crown & 3 orbiting molten fireballs! */
export function buildBrandRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildLegendaryHumanoid(ctx, {
    prefix: 'brand',
    torsoType: 'heroicMale',
    armorHex: '#261410',
    trimHex: '#ff6418',
    clothHex: '#2a1c18',
    skinHex: '#261410',
    eyeHex: '#ffe044',
    browHex: '#ff6418',
    emissiveHex: '#c83c0c',
    textureKind: 'magma',
  });
  const magma = ctx.glow('brMagma', '#ff6418');
  const solar = ctx.glow('brSolar', '#ffd844');

  // Molten magma chest ribs
  for (let i = 0; i < 3; i++) {
    ctx.add(MeshBuilder.CreateTorus(`brRib_${i}_${uid}`, { diameter: 0.56 - i * 0.06, thickness: 0.045, tessellation: 12 }, scene), b.torsoNode, magma).position.set(0, 0.62 - i * 0.14, 0.02);
  }
  // Blazing Multi-Spire Flame Crown Hair!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tongue = ctx.add(MeshBuilder.CreateCylinder(`brFl_${i}_${uid}`, { diameterTop: 0.015, diameterBottom: 0.14, height: 0.48 + (i % 2) * 0.18, tessellation: 6 }, scene), b.headNode, i % 2 === 0 ? solar : magma);
    tongue.position.set(Math.cos(a) * 0.1, 0.52, Math.sin(a) * 0.1);
    tongue.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
  }
  // Blazing Flame Fists!
  for (const h of [b.left.handSocket, b.right.handSocket]) {
    ctx.add(MeshBuilder.CreateSphere(`brFist_${uid}`, { diameter: 0.3 }, scene), h, solar);
  }
  // 3 Orbiting Molten Fireballs!
  const orbitNode = new TransformNode(`brOrbit_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.68, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.add(MeshBuilder.CreateSphere(`brFB_${i}_${uid}`, { diameter: 0.28 }, scene), orbitNode, i === 0 ? solar : magma).position.set(Math.cos(a) * 0.78, Math.sin(a * 2) * 0.14, Math.sin(a) * 0.78);
  }

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, orbitNode,
    motionStyle: 'caster', headHeight: 2.38, muzzleOffset: new Vector3(0, 1.42, 0.7), baseHoverY: 0, baseScale: 1.18, label: '复仇焰魂·布兰德',
  };
}

/** 3. AURELION SOL (铸星龙王·奥瑞利安·索尔) — Majestic levitating Cosmic Star-Dragon, golden Targon Crown & 3 orbiting Celestial Stars! */
export function buildAurelionSolRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`asolBody_${uid}`, scene);
  const nebulaBlue = ctx.pbr('asolBlue', '#223882', { metallic: 0.48, roughness: 0.24, emissiveHex: '#1e429c', emissiveScale: 0.38, textureKind: 'armor' });
  const starGold = ctx.pbr('asolGold', '#f5ca4c', { metallic: 0.92, roughness: 0.2 });
  const starCyan = ctx.glow('asolCyan', '#66e2ff');
  const coreWhite = ctx.glow('asolStar', '#fff6b8');

  const torsoNode = new TransformNode(`asolTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.96, 0);
  // Serpentine Cosmic Dragon Upper Chest + Dorsal Star-Fin
  ctx.add(MeshBuilder.CreateSphere(`asolChest_${uid}`, { diameterX: 0.72, diameterY: 0.78, diameterZ: 0.64 }, scene), torsoNode, nebulaBlue).position.set(0, 0.45, 0.08);
  ctx.add(MeshBuilder.CreateBox(`asolFin_${uid}`, { width: 0.14, height: 0.6, depth: 0.36 }, scene), torsoNode, starCyan).position.set(0, 0.56, -0.26);

  // Sweeping S-Curved Cosmic Dragon Tail!
  const tailNode = new TransformNode(`asolTail_${uid}`, scene);
  tailNode.parent = torsoNode;
  tailNode.position.set(0, 0.14, -0.14);
  buildTaperedCurve(
    ctx,
    tailNode,
    'asolSerpent',
    [
      new Vector3(0, 0.1, 0),
      new Vector3(0.28, -0.1, -0.35),
      new Vector3(-0.24, -0.32, -0.78),
      new Vector3(0.22, -0.46, -1.2),
      new Vector3(0, -0.38, -1.55),
    ],
    0.26,
    0.05,
    nebulaBlue,
    12,
  );

  // Sculpted Horned Cosmic Dragon Head + Golden Targon Crown!
  const headNode = new TransformNode(`asolHead_${uid}`, scene);
  headNode.parent = torsoNode;
  headNode.position.set(0, 0.96, 0.22);
  ctx.add(MeshBuilder.CreateSphere(`asolSk_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.56 }, scene), headNode, nebulaBlue).position.set(0, 0.18, 0);
  ctx.add(MeshBuilder.CreateBox(`asolSn_${uid}`, { width: 0.28, height: 0.22, depth: 0.4 }, scene), headNode, nebulaBlue).position.set(0, 0.12, 0.32);
  const crown = ctx.add(MeshBuilder.CreateTorus(`asolCr_${uid}`, { diameter: 0.56, thickness: 0.075, tessellation: 14 }, scene), headNode, starGold);
  crown.position.set(0, 0.38, -0.02);
  crown.rotation.x = 0.25;
  for (const s of [-1, 1] as const) {
    ctx.add(MeshBuilder.CreateSphere(`asolEye_${s}_${uid}`, { diameter: 0.09 }, scene), headNode, coreWhite).position.set(s * 0.14, 0.22, 0.24);
    buildTaperedCurve(ctx, headNode, `asolHorn_${s}`, [new Vector3(s * 0.18, 0.34, -0.06), new Vector3(s * 0.32, 0.56, -0.36), new Vector3(s * 0.38, 0.72, -0.62)], 0.065, 0.02, starGold);
  }

  const left = buildArticulatedArm(ctx, torsoNode, -1, { shoulderPos: new Vector3(-0.4, 0.62, 0.12), upperLen: 0.36, foreLen: 0.32, thickness: 0.135, upperMat: nebulaBlue, foreMat: starCyan, handMat: starGold });
  const right = buildArticulatedArm(ctx, torsoNode, 1, { shoulderPos: new Vector3(0.4, 0.62, 0.12), upperLen: 0.36, foreLen: 0.32, thickness: 0.135, upperMat: nebulaBlue, foreMat: starCyan, handMat: starGold });

  // Iconic 3 Orbiting Celestial Stars + Orbital Ring!
  const orbitNode = new TransformNode(`asolOrbit_${uid}`, scene);
  orbitNode.parent = torsoNode;
  orbitNode.position.set(0, 0.45, 0);
  ctx.add(MeshBuilder.CreateTorus(`asolRing_${uid}`, { diameter: 2.05, thickness: 0.03, tessellation: 28 }, scene), orbitNode, starCyan).rotation.x = 0.14;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.add(MeshBuilder.CreatePolyhedron(`asolSt_${i}_${uid}`, { type: 1, size: 0.22 }, scene), orbitNode, i === 0 ? coreWhite : starCyan).position.set(Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02);
  }

  const dummyL = new TransformNode(`asolLegL_${uid}`, scene);
  dummyL.parent = bodyGroup;
  const dummyR = new TransformNode(`asolLegR_${uid}`, scene);
  dummyR.parent = bodyGroup;

  return {
    bodyGroup, torsoNode, headNode,
    leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg: dummyL, rightLeg: dummyR, tailNode, orbitNode,
    motionStyle: 'levitating', headHeight: 2.52, muzzleOffset: new Vector3(0, 1.68, 0.88), baseHoverY: 0.22, baseScale: 1.2, label: '铸星龙王·奥瑞利安·索尔',
  };
}

/** 4. MORDEKAISER (铁铠冥魂·莫德凯撒) — Towering obsidian-steel revenant radiating spectral jade soulfire, horned iron crown & Nightfall war-mace! */
export function buildMordekaiserRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildLegendaryHumanoid(ctx, {
    prefix: 'morde',
    torsoType: 'muscularBrawler',
    armorHex: '#262e36',
    trimHex: '#181e24',
    clothHex: '#141a1e',
    skinHex: '#141a1e',
    eyeHex: '#22ffb4',
    browHex: '#141a1e',
    maskCovered: true,
    cape: true,
    pauldronScale: 1.52,
  });
  const soulGreen = ctx.glow('mordeSoul', '#22ffb4');

  // Spectral Soul-Cage chest glow + Twin-Horned Iron Crown Helm!
  ctx.add(MeshBuilder.CreateCylinder(`mordeCore_${uid}`, { diameter: 0.34, height: 0.38, tessellation: 8 }, scene), b.torsoNode, soulGreen).position.set(0, 0.56, 0.16);
  ctx.add(MeshBuilder.CreateCylinder(`mordeHelm_${uid}`, { diameterTop: 0.38, diameterBottom: 0.44, height: 0.44, tessellation: 8 }, scene), b.headNode, b.armor).position.set(0, 0.24, 0);
  for (const s of [-1, 1] as const) {
    const h = ctx.add(MeshBuilder.CreateCylinder(`mordeHorn_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.15, height: 0.64, tessellation: 6 }, scene), b.headNode, b.armor);
    h.position.set(s * 0.26, 0.58, 0);
    h.rotation.z = -s * 0.36;
  }
  // NIGHTFALL — Colossal Spiked Spectral War-Mace!
  const mace = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'mace', shaftLen: 2.12, shaftMat: b.trim, headMat: b.armor, glowMat: soulGreen });
  mace.rotation.x = Math.PI * 0.45;

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'colossus', headHeight: 2.55, muzzleOffset: new Vector3(0.45, 1.54, 0.88), baseHoverY: 0, baseScale: 1.24, label: '铁铠冥魂·莫德凯撒',
  };
}

/** 5. LEE SIN (盲僧·李青) — Bare muscular martial artist, iconic crimson blindfold & trailing ribbons, blazing Dragon-Chi fists & golden dragon halo! */
export function buildLeeSinRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildLegendaryHumanoid(ctx, {
    prefix: 'lee',
    torsoType: 'muscularBrawler',
    armorHex: '#dca47e',
    trimHex: '#e8dec8',
    clothHex: '#2c303a',
    skinHex: '#dca47e',
    eyeHex: '#b81c28',
    browHex: '#181414',
    bootHex: '#e8dec8',
    textureKind: 'cloth',
  });
  const crimson = ctx.pbr('leeRed', '#b81c28', { metallic: 0.12, roughness: 0.54, textureKind: 'cloth' });
  const hair = ctx.pbr('leeHair', '#181414', { metallic: 0.12, roughness: 0.5 });
  const chiGold = ctx.glow('leeChi', '#ffbe38');

  // Iconic Crimson Cloth Blindfold + Trailing Ribbons + Braided Martial Ponytail!
  ctx.add(MeshBuilder.CreateCylinder(`leeBlind_${uid}`, { diameter: 0.49, height: 0.15, tessellation: 14 }, scene), b.headNode, crimson).position.set(0, 0.22, 0.01);
  for (const s of [-1, 1] as const) {
    const tail = ctx.add(MeshBuilder.CreateBox(`leeRib_${s}_${uid}`, { width: 0.085, height: 0.56, depth: 0.03 }, scene), b.headNode, crimson);
    tail.position.set(s * 0.09, 0.06, -0.28);
    tail.rotation.set(0.45, 0, s * 0.18);
  }
  buildTaperedCurve(ctx, b.headNode, 'leeBraid', [new Vector3(0, 0.24, -0.2), new Vector3(0, 0.02, -0.34), new Vector3(0, -0.32, -0.38)], 0.065, 0.03, hair);
  // Radiant Golden Dragon-Chi Martial Ring behind back + Blazing Fists!
  const orbitNode = new TransformNode(`leeChiHalo_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.72, -0.36);
  ctx.add(MeshBuilder.CreateTorus(`leeChiR_${uid}`, { diameter: 1.02, thickness: 0.06, tessellation: 22 }, scene), orbitNode, chiGold);
  for (const h of [b.left.handSocket, b.right.handSocket]) {
    ctx.add(MeshBuilder.CreateSphere(`leeFist_${uid}`, { diameter: 0.3 }, scene), h, chiGold);
  }

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, orbitNode,
    motionStyle: 'agile', headHeight: 2.24, muzzleOffset: new Vector3(0, 1.32, 0.65), baseHoverY: 0, baseScale: 1.18, label: '盲僧·李青',
  };
}

/** 6. URGOT (无畏战车·厄加特) — 6-Legged Zaun Hextech Spider-Crab Mech Chassis, glowing emerald chemtech respirator & massive arm cannon! */
export function buildUrgotRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`urgBody_${uid}`, scene);
  const iron = ctx.pbr('urgIron', '#424a46', { metallic: 0.82, roughness: 0.36, textureKind: 'armor' });
  const brass = ctx.pbr('urgBrass', '#9a7a3a', { metallic: 0.8, roughness: 0.32 });
  const paleSkin = ctx.pbr('urgSkin', '#b2b8a8', { metallic: 0.08, roughness: 0.66 });
  const chemGreen = ctx.glow('urgChem', '#46ff5c');

  const torsoNode = new TransformNode(`urgTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.72, 0);
  buildSculptedTorso(ctx, torsoNode, 'muscularBrawler', paleSkin, iron, brass);

  // Heavy Armored Hex-Spider Chassis + 6 Articulated Crab Legs with Glowing Shotgun Knees!
  ctx.add(MeshBuilder.CreateCylinder(`urgCh_${uid}`, { diameterTop: 0.9, diameterBottom: 1.0, height: 0.4, tessellation: 6 }, scene), torsoNode, iron).position.set(0, -0.04, 0);
  const legNodes: TransformNode[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const legRoot = new TransformNode(`urgLeg_${i}_${uid}`, scene);
    legRoot.parent = bodyGroup;
    legRoot.position.set(Math.cos(a) * 0.46, 0.68, Math.sin(a) * 0.46);
    legRoot.rotation.y = -a;
    const femur = ctx.add(MeshBuilder.CreateBox(`urgFem_${i}_${uid}`, { width: 0.44, height: 0.17, depth: 0.19 }, scene), legRoot, iron);
    femur.position.set(0.22, 0.06, 0);
    femur.rotation.z = 0.25;
    ctx.add(MeshBuilder.CreateSphere(`urgKnee_${i}_${uid}`, { diameter: 0.22 }, scene), legRoot, chemGreen).position.set(0.42, 0.12, 0);
    const tibia = ctx.add(MeshBuilder.CreateCylinder(`urgTib_${i}_${uid}`, { diameterTop: 0.17, diameterBottom: 0.075, height: 0.8, tessellation: 8 }, scene), legRoot, brass);
    tibia.position.set(0.48, -0.26, 0);
    tibia.rotation.z = -0.14;
    legNodes.push(legRoot);
  }

  // Chem-Furnace Belly Grinder + Twin Back Chem-Canisters!
  const belly = ctx.add(MeshBuilder.CreateCylinder(`urgBelly_${uid}`, { diameter: 0.38, height: 0.24, tessellation: 10 }, scene), torsoNode, chemGreen);
  belly.rotation.x = Math.PI * 0.5;
  belly.position.set(0, 0.38, 0.28);
  for (const s of [-1, 1] as const) {
    ctx.add(MeshBuilder.CreateCylinder(`urgTank_${s}_${uid}`, { diameter: 0.24, height: 0.58, tessellation: 10 }, scene), torsoNode, chemGreen).position.set(s * 0.26, 0.74, -0.34);
  }

  // Bald Dreadnought Head + Glowing Emerald Chemtech Respirator Mask!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#b2b8a8', eyeHex: '#52ff64', browHex: '#424a46', fierceBrows: true, maskCovered: true, scale: 1.04,
  });
  headNode.position.set(0, 0.88, 0.04);
  ctx.add(MeshBuilder.CreateBox(`urgResp_${uid}`, { width: 0.34, height: 0.2, depth: 0.26 }, scene), headNode, iron).position.set(0, 0.12, 0.16);
  ctx.add(MeshBuilder.CreateBox(`urgRGlow_${uid}`, { width: 0.24, height: 0.085, depth: 0.06 }, scene), headNode, chemGreen).position.set(0, 0.12, 0.28);

  const left = buildArticulatedArm(ctx, torsoNode, -1, { shoulderPos: new Vector3(-0.52, 0.72, 0), upperLen: 0.36, foreLen: 0.36, thickness: 0.18, upperMat: paleSkin, foreMat: iron, handMat: iron, pauldronMat: brass, pauldronTrimMat: chemGreen, pauldronScale: 1.28 });
  const right = buildArticulatedArm(ctx, torsoNode, 1, { shoulderPos: new Vector3(0.52, 0.72, 0), upperLen: 0.36, foreLen: 0.36, thickness: 0.18, upperMat: iron, foreMat: brass, handMat: iron, pauldronMat: iron, pauldronTrimMat: chemGreen, pauldronScale: 1.38 });
  // Massive Twin-Barrel Chemtech Arm Cannon!
  const cannon = ctx.add(MeshBuilder.CreateCylinder(`urgCan_${uid}`, { diameterTop: 0.26, diameterBottom: 0.32, height: 0.96, tessellation: 10 }, scene), right.handSocket, iron);
  cannon.rotation.x = Math.PI * 0.5;
  cannon.position.set(0.06, 0, 0.42);
  const muz = ctx.add(MeshBuilder.CreateCylinder(`urgMuz_${uid}`, { diameter: 0.22, height: 0.16, tessellation: 10 }, scene), right.handSocket, chemGreen);
  muz.rotation.x = Math.PI * 0.5;
  muz.position.set(0.06, 0, 0.9);

  return {
    bodyGroup, torsoNode, headNode,
    leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg: legNodes[0], rightLeg: legNodes[3],
    motionStyle: 'colossus', headHeight: 2.38, muzzleOffset: new Vector3(0.46, 1.32, 1.08), baseHoverY: 0, baseScale: 1.2, label: '无畏战车·厄加特',
  };
}

/** 7. KAYN (影流之镰·凯隐) — Half-human / half-Darkin corrupted body, demon right arm & horn, wielding Rhaast — colossal living Crimson Darkin Scythe! */
export function buildKaynRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildLegendaryHumanoid(ctx, {
    prefix: 'kayn',
    torsoType: 'heroicMale',
    armorHex: '#e8ccb8',
    trimHex: '#8f1224',
    clothHex: '#181824',
    skinHex: '#e8ccb8',
    eyeHex: '#ff2444',
    browHex: '#141624',
    bootHex: '#8f1224',
    fierceBrows: true,
    cape: true,
  });
  const darkHair = ctx.pbr('kaynHair', '#141624', { metallic: 0.14, roughness: 0.46 });
  const bloodGlow = ctx.glow('kaynGlow', '#ff2244');
  const shadowBlue = ctx.glow('kaynSh', '#38b6ff');

  // Asymmetrical Darkin Corrupted Right Chest & Shoulder + Single Demon Horn!
  ctx.add(MeshBuilder.CreateSphere(`kaynCor_${uid}`, { diameterX: 0.42, diameterY: 0.44, diameterZ: 0.38 }, scene), b.torsoNode, b.trim).position.set(0.18, 0.62, 0.04);
  ctx.add(MeshBuilder.CreateSphere(`kaynPauld_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.42 }, scene), b.right.shoulder, b.trim).position.set(0.08, 0.08, 0);
  ctx.add(MeshBuilder.CreateSphere(`kaynCap_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, darkHair).position.set(0, 0.28, -0.04);
  const horn = ctx.add(MeshBuilder.CreateCylinder(`kaynHorn_${uid}`, { diameterTop: 0.015, diameterBottom: 0.11, height: 0.46, tessellation: 6 }, scene), b.headNode, b.trim);
  horn.position.set(0.2, 0.46, 0.02);
  horn.rotation.z = -0.36;
  ctx.add(MeshBuilder.CreateBox(`kaynStr_${uid}`, { width: 0.08, height: 0.5, depth: 0.08 }, scene), b.headNode, shadowBlue).position.set(-0.2, 0.12, -0.14);

  // Iconic RHAAST — Massive Curved Living Crimson Darkin Scythe with Glowing Eye!
  const scythe = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'scythe', shaftLen: 2.08, shaftMat: b.cloth, headMat: b.trim, glowMat: bloodGlow });
  scythe.rotation.x = Math.PI * 0.45;
  ctx.add(MeshBuilder.CreateSphere(`kaynSEye_${uid}`, { diameter: 0.19 }, scene), scythe, bloodGlow).position.set(0, 1.72, 0.08);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'agile', headHeight: 2.28, muzzleOffset: new Vector3(0.42, 1.44, 0.84), baseHoverY: 0, baseScale: 1.18, label: '影流之镰·凯隐',
  };
}

/** 8. SYLAS (解脱者·塞拉斯) — Muscular unchained Demacian rebel, massive gold-petricite wrist shackles & twin glowing violet arcane chains! */
export function buildSylasRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildLegendaryHumanoid(ctx, {
    prefix: 'syl',
    torsoType: 'muscularBrawler',
    armorHex: '#dfb698',
    trimHex: '#e2b64c',
    clothHex: '#2c303a',
    skinHex: '#dfb698',
    eyeHex: '#b46cff',
    browHex: '#221c1e',
    bootHex: '#d4d8e2',
    fierceBrows: true,
    textureKind: 'cloth',
  });
  const petricite = ctx.pbr('sylPet', '#d4d8e2', { metallic: 0.58, roughness: 0.34 });
  const hair = ctx.pbr('sylHair', '#221c1e', { metallic: 0.14, roughness: 0.54 });
  const arcane = ctx.glow('sylArcane', '#a654ff');

  // Broken Petricite Collar Shackle + Tousled Dark Rebel Hair
  ctx.add(MeshBuilder.CreateTorus(`sylNeck_${uid}`, { diameter: 0.48, thickness: 0.09, tessellation: 14 }, scene), b.torsoNode, b.trim).position.set(0, 0.84, 0);
  ctx.add(MeshBuilder.CreateSphere(`sylCap_${uid}`, { diameterX: 0.48, diameterY: 0.36, diameterZ: 0.48 }, scene), b.headNode, hair).position.set(0, 0.28, -0.04);

  // Iconic Massive Petricite Wrist Shackles + Whipping Glowing Arcane Chains!
  for (const [s, arm] of [[-1, b.left], [1, b.right]] as const) {
    ctx.add(MeshBuilder.CreateCylinder(`sylSh_${s}_${uid}`, { diameter: 0.28, height: 0.28, tessellation: 10 }, scene), arm.forearm, b.trim).position.set(0, -0.22, 0);
    for (let k = 0; k < 4; k++) {
      const link = ctx.add(MeshBuilder.CreateTorus(`sylLk_${s}_${k}_${uid}`, { diameter: 0.17, thickness: 0.045, tessellation: 10 }, scene), arm.handSocket, k % 2 === 0 ? arcane : petricite);
      link.position.set(s * (0.06 + k * 0.045), -0.08 - k * 0.06, 0.2 + k * 0.18);
      link.rotation.y = k % 2 === 0 ? 0 : Math.PI * 0.5;
    }
  }

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'paladin', headHeight: 2.28, muzzleOffset: new Vector3(0, 1.36, 0.8), baseHoverY: 0, baseScale: 1.19, label: '解脱者·塞拉斯',
  };
}

/** 9. BEL'VETH (虚空女皇·卑尔维斯) — Ethereal levitating royal-violet Void Empress with enormous swept Manta-Ray Void Wings & crowned false head! */
export function buildBelvethRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`belvBody_${uid}`, scene);
  const royalViolet = ctx.pbr('belvVi', '#4c1e78', { metallic: 0.36, roughness: 0.34, emissiveHex: '#260842', emissiveScale: 0.35, textureKind: 'armor' });
  const lavender = ctx.pbr('belvLav', '#b894e8', { metallic: 0.24, roughness: 0.4 });
  const goldTrim = ctx.pbr('belvGold', '#e6c468', { metallic: 0.86, roughness: 0.24 });
  const voidMagenta = ctx.glow('belvMag', '#ff48e6');

  const torsoNode = new TransformNode(`belvTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.96, 0);
  buildSculptedTorso(ctx, torsoNode, 'athleticFemale', royalViolet, lavender, goldTrim);
  // Void-Silk Lower Empress Skirt Tendrils + Chest True-Void Eye!
  ctx.add(MeshBuilder.CreateCylinder(`belvSk_${uid}`, { diameterTop: 0.38, diameterBottom: 0.86, height: 0.88, tessellation: 12 }, scene), torsoNode, royalViolet).position.set(0, -0.36, 0);
  ctx.add(MeshBuilder.CreateSphere(`belvEye_${uid}`, { diameter: 0.22 }, scene), torsoNode, voidMagenta).position.set(0, 0.56, 0.24);

  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#b894e8', eyeHex: '#ff48e6', browHex: '#4c1e78', scale: 0.96,
  });
  headNode.position.set(0, 0.84, 0.02);
  ctx.add(MeshBuilder.CreateTorus(`belvCr_${uid}`, { diameter: 0.44, thickness: 0.055, tessellation: 14 }, scene), headNode, goldTrim).position.set(0, 0.4, 0);
  ctx.add(MeshBuilder.CreatePolyhedron(`belvGem_${uid}`, { type: 1, size: 0.11 }, scene), headNode, voidMagenta).position.set(0, 0.5, 0.1);

  // Iconic ENORMOUS Swept Manta-Ray Void Wings!
  const wingLeft = new TransformNode(`belvWingL_${uid}`, scene);
  wingLeft.parent = torsoNode;
  wingLeft.position.set(-0.24, 0.56, -0.14);
  const wingRight = new TransformNode(`belvWingR_${uid}`, scene);
  wingRight.parent = torsoNode;
  wingRight.position.set(0.24, 0.56, -0.14);
  for (const [side, wNode] of [[-1, wingLeft], [1, wingRight]] as const) {
    const fin = ctx.add(MeshBuilder.CreateBox(`belvFin_${side}_${uid}`, { width: 1.12, height: 0.76, depth: 0.065 }, scene), wNode, royalViolet);
    fin.position.set(side * 0.58, 0.06, -0.1);
    fin.rotation.set(0, -side * 0.26, side * 0.28);
    const vein = ctx.add(MeshBuilder.CreateBox(`belvVein_${side}_${uid}`, { width: 1.04, height: 0.085, depth: 0.085 }, scene), wNode, voidMagenta);
    vein.position.set(side * 0.56, 0.34, -0.08);
    vein.rotation.set(0, -side * 0.26, side * 0.28);
    const tip = ctx.add(MeshBuilder.CreateCylinder(`belvTip_${side}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.17, height: 0.56, tessellation: 6 }, scene), wNode, lavender);
    tip.position.set(side * 1.12, 0.38, -0.22);
    tip.rotation.z = -side * 0.72;
  }

  const left = buildArticulatedArm(ctx, torsoNode, -1, { shoulderPos: new Vector3(-0.34, 0.66, 0.06), upperLen: 0.34, foreLen: 0.34, thickness: 0.11, upperMat: lavender, foreMat: royalViolet, handMat: voidMagenta });
  const right = buildArticulatedArm(ctx, torsoNode, 1, { shoulderPos: new Vector3(0.34, 0.66, 0.06), upperLen: 0.34, foreLen: 0.34, thickness: 0.11, upperMat: lavender, foreMat: royalViolet, handMat: voidMagenta });

  const dummyL = new TransformNode(`belvLegL_${uid}`, scene);
  dummyL.parent = bodyGroup;
  const dummyR = new TransformNode(`belvLegR_${uid}`, scene);
  dummyR.parent = bodyGroup;

  return {
    bodyGroup, torsoNode, headNode,
    leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg: dummyL, rightLeg: dummyR, wingLeft, wingRight,
    motionStyle: 'levitating', headHeight: 2.48, muzzleOffset: new Vector3(0, 1.54, 0.78), baseHoverY: 0.2, baseScale: 1.18, label: '虚空女皇·卑尔维斯',
  };
}

/** 10. VEIGAR (约德尔大王·维迦 / 隐藏5费) — Crooked Wizard Hat, Blazing Golden Eyes, Dark-Matter Staff & Royal Violet Cloak! */
export function buildVeigarRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`veigBody_${uid}`, scene);
  const darkRobe = ctx.pbr('veigRobe', '#23164a', { metallic: 0.22, roughness: 0.46, textureKind: 'cloth' });
  const royalGold = ctx.pbr('veigGold', '#f0c448', { metallic: 0.88, roughness: 0.2 });
  const shadowFace = ctx.pbr('veigFace', '#0c0818', { metallic: 0.1, roughness: 0.72 });
  const arcaneViolet = ctx.glow('veigArc', '#b454ff');
  const eyeGold = ctx.glow('veigEye', '#ffe04a');

  const torsoNode = new TransformNode(`veigTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.54, 0);
  // Wide flared dark sorcerer robe skirt + armored collar
  ctx.add(MeshBuilder.CreateCylinder(`veigSkirt_${uid}`, { diameterTop: 0.36, diameterBottom: 0.74, height: 0.76, tessellation: 12 }, scene), torsoNode, darkRobe).position.set(0, 0.22, 0);
  ctx.add(MeshBuilder.CreateTorus(`veigCollar_${uid}`, { diameter: 0.56, thickness: 0.08, tessellation: 14 }, scene), torsoNode, royalGold).position.set(0, 0.62, 0);

  const headNode = new TransformNode(`veigHead_${uid}`, scene);
  headNode.parent = torsoNode;
  headNode.position.set(0, 0.72, 0.02);
  ctx.add(MeshBuilder.CreateSphere(`veigSkull_${uid}`, { diameter: 0.46 }, scene), headNode, shadowFace).position.set(0, 0.18, 0);
  // Twin piercing glowing golden eyes peeking from under the brim!
  for (const side of [-1, 1]) {
    const eye = ctx.add(MeshBuilder.CreateSphere(`veigEye_${side}_${uid}`, { diameter: 0.11 }, scene), headNode, eyeGold);
    eye.position.set(side * 0.1, 0.2, 0.19);
    eye.scaling.set(1.2, 0.65, 0.6);
  }
  // Iconic Oversized Crooked Wizard Hat!
  ctx.add(MeshBuilder.CreateCylinder(`veigBrim_${uid}`, { diameterTop: 1.08, diameterBottom: 1.16, height: 0.07, tessellation: 16 }, scene), headNode, darkRobe).position.set(0, 0.36, 0);
  ctx.add(MeshBuilder.CreateTorus(`veigBand_${uid}`, { diameter: 0.58, thickness: 0.07, tessellation: 14 }, scene), headNode, royalGold).position.set(0, 0.42, 0);
  const cone1 = ctx.add(MeshBuilder.CreateCylinder(`veigHat1_${uid}`, { diameterTop: 0.26, diameterBottom: 0.58, height: 0.56, tessellation: 12 }, scene), headNode, darkRobe);
  cone1.position.set(0, 0.66, -0.04);
  cone1.rotation.x = -0.18;
  const cone2 = ctx.add(MeshBuilder.CreateCylinder(`veigHat2_${uid}`, { diameterTop: 0.03, diameterBottom: 0.28, height: 0.48, tessellation: 10 }, scene), headNode, darkRobe);
  cone2.position.set(0.08, 1.04, -0.2);
  cone2.rotation.set(-0.55, 0, -0.25);

  const left = buildArticulatedArm(ctx, torsoNode, -1, { shoulderPos: new Vector3(-0.34, 0.54, 0.04), upperLen: 0.26, foreLen: 0.26, thickness: 0.13, upperMat: darkRobe, foreMat: royalGold, handMat: shadowFace });
  const right = buildArticulatedArm(ctx, torsoNode, 1, { shoulderPos: new Vector3(0.34, 0.54, 0.04), upperLen: 0.26, foreLen: 0.26, thickness: 0.13, upperMat: darkRobe, foreMat: royalGold, handMat: shadowFace });

  // Tall Crooked Dark-Matter Sorcerer Staff in right hand!
  const staff = new TransformNode(`veigStaff_${uid}`, scene);
  staff.parent = right.handSocket;
  staff.position.set(0, 0.04, 0.14);
  staff.rotation.x = 0.24;
  ctx.add(MeshBuilder.CreateCylinder(`veigPole_${uid}`, { diameter: 0.08, height: 1.75, tessellation: 8 }, scene), staff, royalGold).position.set(0, 0.45, 0);
  ctx.add(MeshBuilder.CreateTorus(`veigCage_${uid}`, { diameter: 0.44, thickness: 0.055, tessellation: 14 }, scene), staff, royalGold).position.set(0, 1.38, 0);
  ctx.add(MeshBuilder.CreatePolyhedron(`veigOrb_${uid}`, { type: 1, size: 0.19 }, scene), staff, arcaneViolet).position.set(0, 1.38, 0);

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, { hipPos: new Vector3(-0.15, 0.5, 0), thighLen: 0.22, shinLen: 0.22, thickness: 0.12, thighMat: darkRobe, bootMat: royalGold });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, { hipPos: new Vector3(0.15, 0.5, 0), thighLen: 0.22, shinLen: 0.22, thickness: 0.12, thighMat: darkRobe, bootMat: royalGold });
  const capeNode = buildFlowingCape(ctx, torsoNode, {
    attachPos: new Vector3(0, 0.56, -0.18),
    topWidth: 0.48,
    bottomWidth: 0.72,
    length: 0.78,
    mainMat: darkRobe,
    trimMat: royalGold,
  });

  return {
    bodyGroup, torsoNode, headNode,
    leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg, rightLeg, capeNode,
    motionStyle: 'caster', headHeight: 2.18, muzzleOffset: new Vector3(0.2, 1.48, 0.72), baseHoverY: 0, baseScale: 1.12, label: '约德尔大王·维迦',
  };
}

/** 11. FIZZ (潮汐海灵·菲兹 / 隐藏5费) — Agile Turquoise Amphibious Trickster, Swept Ocean Crests & Golden Seastone Trident! */
export function buildFizzRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`fizzBody_${uid}`, scene);
  const aquaSkin = ctx.pbr('fizzSkin', '#2cb8d4', { metallic: 0.16, roughness: 0.36 });
  const deepTeal = ctx.pbr('fizzTeal', '#126486', { metallic: 0.34, roughness: 0.38 });
  const seaGold = ctx.pbr('fizzGold', '#f0c850', { metallic: 0.88, roughness: 0.2 });
  const tideGlow = ctx.glow('fizzGlow', '#4ef2ff');

  const torsoNode = new TransformNode(`fizzTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.62, 0);
  buildSculptedTorso(ctx, torsoNode, 'athleticFemale', deepTeal, aquaSkin, seaGold);

  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#2cb8d4', eyeHex: '#ffe04a', browHex: '#126486', scale: 1.05,
  });
  headNode.position.set(0, 0.74, 0.04);
  // Iconic Swept Amphibious Head Tendrils & Dorsal Head Fin!
  for (const side of [-1, 1]) {
    const tendril = ctx.add(MeshBuilder.CreateCylinder(`fizzTend_${side}_${uid}`, { diameterTop: 0.03, diameterBottom: 0.14, height: 0.56, tessellation: 8 }, scene), headNode, deepTeal);
    tendril.position.set(side * 0.24, 0.18, -0.18);
    tendril.rotation.set(-0.85, 0, -side * 0.35);
  }
  const headFin = ctx.add(MeshBuilder.CreateBox(`fizzHFin_${uid}`, { width: 0.06, height: 0.36, depth: 0.34 }, scene), headNode, tideGlow);
  headFin.position.set(0, 0.42, -0.06);

  const left = buildArticulatedArm(ctx, torsoNode, -1, { shoulderPos: new Vector3(-0.32, 0.58, 0.04), upperLen: 0.28, foreLen: 0.28, thickness: 0.11, upperMat: aquaSkin, foreMat: seaGold, handMat: aquaSkin });
  const right = buildArticulatedArm(ctx, torsoNode, 1, { shoulderPos: new Vector3(0.32, 0.58, 0.04), upperLen: 0.28, foreLen: 0.28, thickness: 0.11, upperMat: aquaSkin, foreMat: seaGold, handMat: aquaSkin });

  // Signature Golden-Cyan Seastone Trident (海石三叉戟)!
  const trident = new TransformNode(`fizzTrident_${uid}`, scene);
  trident.parent = right.handSocket;
  trident.position.set(0, 0.05, 0.16);
  trident.rotation.x = 0.28;
  ctx.add(MeshBuilder.CreateCylinder(`fizzShaft_${uid}`, { diameter: 0.07, height: 1.85, tessellation: 8 }, scene), trident, seaGold).position.set(0, 0.5, 0);
  ctx.add(MeshBuilder.CreateBox(`fizzCross_${uid}`, { width: 0.54, height: 0.09, depth: 0.09 }, scene), trident, seaGold).position.set(0, 1.38, 0);
  for (const offset of [-0.22, 0, 0.22]) {
    const prong = ctx.add(MeshBuilder.CreateCylinder(`fizzProng_${offset}_${uid}`, { diameterTop: 0.015, diameterBottom: 0.08, height: offset === 0 ? 0.52 : 0.4, tessellation: 6 }, scene), trident, tideGlow);
    prong.position.set(offset, 1.56 + (offset === 0 ? 0.06 : 0), 0);
  }

  // Agile Aquatic Tail
  const tailNode = new TransformNode(`fizzTail_${uid}`, scene);
  tailNode.parent = torsoNode;
  tailNode.position.set(0, 0.06, -0.2);
  const tailSeg = ctx.add(MeshBuilder.CreateCylinder(`fizzTSeg_${uid}`, { diameterTop: 0.04, diameterBottom: 0.14, height: 0.62, tessellation: 8 }, scene), tailNode, aquaSkin);
  tailSeg.position.set(0, -0.06, -0.28);
  tailSeg.rotation.x = -1.25;

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, { hipPos: new Vector3(-0.15, 0.58, 0), thighLen: 0.27, shinLen: 0.27, thickness: 0.11, thighMat: aquaSkin, bootMat: deepTeal });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, { hipPos: new Vector3(0.15, 0.58, 0), thighLen: 0.27, shinLen: 0.27, thickness: 0.11, thighMat: aquaSkin, bootMat: deepTeal });

  return {
    bodyGroup, torsoNode, headNode,
    leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg, rightLeg, tailNode,
    motionStyle: 'agile', headHeight: 2.08, muzzleOffset: new Vector3(0, 1.25, 0.72), baseHoverY: 0, baseScale: 1.12, label: '潮汐海灵·菲兹',
  };
}
