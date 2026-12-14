import { MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  buildArticulatedArm,
  buildArticulatedLeg,
  buildFlowingCape,
  buildHeroicPolearm,
  buildHeroicStaff,
  buildHeroicSword,
  buildSculptedHead,
  buildSculptedTorso,
  buildTaperedCurve,
  type BespokeChampionRig,
  type SculptContext,
} from './sculptKit';

/* ═══════════════════════════════════════════════════════════════════════════
 *  ALL 12 4-COST BESPOKE SCULPTED CHAMPIONS (Studio LoL-Inspired Silhouettes)
 *  mage(Lux), lissandra, assassin(Zed), jinx, jhin, ahri,
 *  sejuani, riven, aphelios, akali, nasus, azir
 * ═══════════════════════════════════════════════════════════════════════════ */

function buildHumanoidBase(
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
    smile?: boolean;
    maskCovered?: boolean;
    cape?: boolean;
    textureKind?: 'armor' | 'cloth' | 'magma' | 'fur';
  },
) {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`${opts.prefix}Body_${uid}`, scene);
  const armor = ctx.pbr(`${opts.prefix}Arm`, opts.armorHex, {
    metallic: 0.55,
    roughness: 0.34,
    textureKind: opts.textureKind ?? 'armor',
  });
  const trim = ctx.pbr(`${opts.prefix}Trim`, opts.trimHex, { metallic: 0.85, roughness: 0.22 });
  const cloth = ctx.pbr(`${opts.prefix}Cloth`, opts.clothHex, {
    metallic: 0.1,
    roughness: 0.62,
    textureKind: 'cloth',
  });
  const skin = ctx.pbr(`${opts.prefix}Skin`, opts.skinHex, { metallic: 0.03, roughness: 0.58 });
  const boot = ctx.pbr(`${opts.prefix}Boot`, opts.bootHex ?? opts.armorHex, { metallic: 0.45, roughness: 0.38 });

  const isFemale = opts.torsoType === 'athleticFemale';
  const hipY = isFemale ? 0.82 : 0.78;

  const torsoNode = new TransformNode(`${opts.prefix}Torso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, hipY, 0);
  buildSculptedTorso(ctx, torsoNode, opts.torsoType, armor, cloth, trim);

  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: opts.skinHex,
    eyeHex: opts.eyeHex,
    browHex: opts.browHex,
    fierceBrows: opts.fierceBrows,
    smile: opts.smile,
    maskCovered: opts.maskCovered,
    scale: isFemale ? 0.96 : 1.0,
  });
  headNode.position.set(0, isFemale ? 0.82 : 0.88, 0.02);

  const shX = isFemale ? 0.35 : opts.torsoType === 'muscularBrawler' ? 0.49 : 0.45;
  const shY = isFemale ? 0.64 : 0.68;
  const armLen = isFemale ? 0.33 : 0.38;
  const armThick = isFemale ? 0.135 : opts.torsoType === 'muscularBrawler' ? 0.22 : 0.19;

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

  const legX = isFemale ? 0.14 : 0.19;
  const thighLen = isFemale ? 0.4 : 0.38;
  const shinLen = isFemale ? 0.42 : 0.4;
  const legThick = isFemale ? 0.15 : 0.21;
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
        attachPos: new Vector3(0, shY + 0.08, -0.2),
        topWidth: shX * 1.15,
        bottomWidth: shX * 1.65,
        length: 1.0,
        mainMat: cloth,
        trimMat: trim,
      })
    : undefined;

  return { bodyGroup, torsoNode, headNode, left, right, leftLeg, rightLeg, capeNode, armor, trim, cloth, skin };
}

/** 1. LUX (光辉女郎·拉克丝 / modelKey: mage) — Silver-gold Demacian mage, flowing blonde ponytail & twin-pronged Prism Light Staff */
export function buildLuxRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'lux',
    torsoType: 'athleticFemale',
    armorHex: '#edf2fa',
    trimHex: '#f0c858',
    clothHex: '#2858b8',
    skinHex: '#f6d6be',
    eyeHex: '#52b8ff',
    browHex: '#d4a840',
    smile: true,
    cape: true,
    pauldronScale: 0.72,
  });
  const blonde = ctx.pbr('luxHair', '#f6d868', { metallic: 0.14, roughness: 0.42 });
  const lightGlow = ctx.glow('luxGlow', '#fff8c8');
  const prismGlow = ctx.glow('luxPrism', '#7ef4ff');

  // Royal pleated battle skirt & chest star gem
  ctx.add(MeshBuilder.CreateCylinder(`luxSkirt_${uid}`, { diameterTop: 0.42, diameterBottom: 0.76, height: 0.46, tessellation: 14 }, scene), b.torsoNode, b.cloth).position.set(0, -0.06, 0);
  ctx.add(MeshBuilder.CreatePolyhedron(`luxGem_${uid}`, { type: 1, size: 0.09 }, scene), b.torsoNode, lightGlow).position.set(0, 0.54, 0.22);

  // Sculpted golden hair crown + flowing blonde ponytail + prism tiara
  ctx.add(MeshBuilder.CreateSphere(`luxCap_${uid}`, { diameterX: 0.48, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, blonde).position.set(0, 0.28, -0.04);
  buildTaperedCurve(ctx, b.headNode, 'luxPony', [new Vector3(0, 0.26, -0.22), new Vector3(0, 0.04, -0.36), new Vector3(0, -0.36, -0.4)], 0.11, 0.035, blonde);
  ctx.add(MeshBuilder.CreatePolyhedron(`luxTiara_${uid}`, { type: 1, size: 0.065 }, scene), b.headNode, prismGlow).position.set(0, 0.46, 0.18);

  // Iconic Light Staff with floating spinning prism crystal
  const staff = buildHeroicStaff(ctx, b.right.handSocket, { shaftLen: 1.72, shaftMat: b.trim, trimMat: b.armor, glowMat: lightGlow });
  staff.rotation.x = Math.PI * 0.44;
  const orbitNode = new TransformNode(`luxOrbit_${uid}`, scene);
  orbitNode.parent = staff;
  orbitNode.position.set(0, 1.56, 0);
  ctx.add(MeshBuilder.CreatePolyhedron(`luxShard_${uid}`, { type: 1, size: 0.13 }, scene), orbitNode, prismGlow).scaling.set(0.72, 1.5, 0.72);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, orbitNode,
    motionStyle: 'caster', headHeight: 2.15, muzzleOffset: new Vector3(0.4, 1.4, 0.75), baseHoverY: 0, baseScale: 1.14, label: '光辉女郎·拉克丝',
  };
}

/** 2. LISSANDRA (冰霜女巫·丽桑卓) — Levitating True-Ice spire gown, towering twin-horned black-ice blindfold crown & orbiting glacial shards */
export function buildLissandraRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`lissBody_${uid}`, scene);
  const darkIce = ctx.pbr('lissDark', '#162848', { metallic: 0.45, roughness: 0.22, textureKind: 'armor' });
  const blackHorn = ctx.pbr('lissHorn', '#0d1526', { metallic: 0.58, roughness: 0.18 });
  const frostSlate = ctx.pbr('lissSlate', '#284c78', { metallic: 0.36, roughness: 0.28 });
  const trueIce = ctx.glow('lissIce', '#6ce8ff');

  const torsoNode = new TransformNode(`lissTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.88, 0);
  buildSculptedTorso(ctx, torsoNode, 'athleticFemale', darkIce, frostSlate, blackHorn);

  // Towering True-Ice Glacial Spire Gown
  ctx.add(MeshBuilder.CreateCylinder(`lissGown_${uid}`, { diameterTop: 0.36, diameterBottom: 0.98, height: 1.02, tessellation: 7 }, scene), torsoNode, darkIce).position.set(0, -0.34, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sp = ctx.add(MeshBuilder.CreateCylinder(`lissSp_${i}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.24, height: 0.76 + (i % 2) * 0.22, tessellation: 5 }, scene), torsoNode, i % 2 === 0 ? trueIce : frostSlate);
    sp.position.set(Math.cos(a) * 0.4, -0.46, Math.sin(a) * 0.4);
    sp.rotation.set(Math.sin(a) * 0.2, a, -Math.cos(a) * 0.2);
  }

  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#cddff5', eyeHex: '#6ce8ff', browHex: '#162848', maskCovered: true, scale: 0.96,
  });
  headNode.position.set(0, 0.82, 0.02);
  // Iconic Twin-Horned Black-Ice Blindfold Crown!
  ctx.add(MeshBuilder.CreateCylinder(`lissVis_${uid}`, { diameterTop: 0.36, diameterBottom: 0.44, height: 0.3, tessellation: 6 }, scene), headNode, blackHorn).position.set(0, 0.26, 0.02);
  for (const s of [-1, 1] as const) {
    buildTaperedCurve(ctx, headNode, `lissHorn_${s}`, [new Vector3(s * 0.14, 0.32, 0), new Vector3(s * 0.34, 0.62, -0.06), new Vector3(s * 0.42, 0.94, -0.1)], 0.09, 0.02, blackHorn);
    ctx.add(MeshBuilder.CreateCylinder(`lissTip_${s}_${uid}`, { diameterTop: 0.015, diameterBottom: 0.075, height: 0.26, tessellation: 5 }, scene), headNode, trueIce).position.set(s * 0.42, 0.96, -0.1);
  }

  const left = buildArticulatedArm(ctx, torsoNode, -1, { shoulderPos: new Vector3(-0.35, 0.64, 0), upperLen: 0.34, foreLen: 0.32, thickness: 0.125, upperMat: darkIce, foreMat: frostSlate, handMat: trueIce, pauldronMat: blackHorn, pauldronTrimMat: trueIce, pauldronScale: 0.92 });
  const right = buildArticulatedArm(ctx, torsoNode, 1, { shoulderPos: new Vector3(0.35, 0.64, 0), upperLen: 0.34, foreLen: 0.32, thickness: 0.125, upperMat: darkIce, foreMat: frostSlate, handMat: trueIce, pauldronMat: blackHorn, pauldronTrimMat: trueIce, pauldronScale: 0.92 });
  for (const h of [left.handSocket, right.handSocket]) {
    const claw = ctx.add(MeshBuilder.CreateCylinder(`lissClaw_${uid}`, { diameterTop: 0.015, diameterBottom: 0.1, height: 0.38, tessellation: 5 }, scene), h, trueIce);
    claw.position.set(0, -0.14, 0.1);
    claw.rotation.x = 0.55;
  }

  const orbitNode = new TransformNode(`lissOrbit_${uid}`, scene);
  orbitNode.parent = torsoNode;
  orbitNode.position.set(0, 0.54, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const sh = ctx.add(MeshBuilder.CreatePolyhedron(`lissSh_${i}_${uid}`, { type: 1, size: 0.13 }, scene), orbitNode, trueIce);
    sh.position.set(Math.cos(a) * 0.72, (i % 2) * 0.14, Math.sin(a) * 0.72);
    sh.scaling.set(0.55, 1.75, 0.55);
  }

  const dummyL = new TransformNode(`lissLegL_${uid}`, scene);
  dummyL.parent = bodyGroup;
  const dummyR = new TransformNode(`lissLegR_${uid}`, scene);
  dummyR.parent = bodyGroup;

  return {
    bodyGroup, torsoNode, headNode,
    leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg: dummyL, rightLeg: dummyR, orbitNode,
    motionStyle: 'levitating', headHeight: 2.38, muzzleOffset: new Vector3(0, 1.48, 0.72), baseHoverY: 0.14, baseScale: 1.14, label: '冰霜女巫·丽桑卓',
  };
}

/** 3. ZED (影流之主·劫 / modelKey: assassin) — Crimson-obsidian shinobi armor, chrome shadow helmet with red visor, twin wrist blades & back shuriken */
export function buildZedRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'zed',
    torsoType: 'heroicMale',
    armorHex: '#1b1d26',
    trimHex: '#c2cedc',
    clothHex: '#8c1624',
    skinHex: '#14161c',
    eyeHex: '#ff1f3d',
    browHex: '#14161c',
    maskCovered: true,
    cape: true,
    pauldronScale: 1.12,
  });
  const redGlow = ctx.glow('zedRed', '#ff2244');
  // Chrome Shadow Helmet & Forehead Crest
  ctx.add(MeshBuilder.CreateSphere(`zedHelm_${uid}`, { diameterX: 0.48, diameterY: 0.44, diameterZ: 0.48 }, scene), b.headNode, b.trim).position.set(0, 0.24, -0.02);
  ctx.add(MeshBuilder.CreateBox(`zedCrest_${uid}`, { width: 0.08, height: 0.34, depth: 0.34 }, scene), b.headNode, b.cloth).position.set(0, 0.44, 0.02);
  // Twin Wrist Shadow Blades
  for (const [side, arm] of [[-1, b.left], [1, b.right]] as const) {
    const blade = ctx.add(MeshBuilder.CreateBox(`zedBl_${side}_${uid}`, { width: 0.06, height: 0.68, depth: 0.15 }, scene), arm.handSocket, b.trim);
    blade.position.set(side * 0.07, -0.18, 0.28);
    blade.rotation.x = Math.PI * 0.38;
    const edge = ctx.add(MeshBuilder.CreateBox(`zedEd_${side}_${uid}`, { width: 0.03, height: 0.62, depth: 0.05 }, scene), arm.handSocket, redGlow);
    edge.position.set(side * 0.07, -0.2, 0.34);
    edge.rotation.x = Math.PI * 0.38;
  }
  // Iconic Crossed Giant Shuriken strapped to back
  const orbitNode = new TransformNode(`zedShur_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.56, -0.34);
  for (let i = 0; i < 4; i++) {
    ctx.add(MeshBuilder.CreateBox(`zedPr_${i}_${uid}`, { width: 0.13, height: 0.62, depth: 0.045 }, scene), orbitNode, b.trim).rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
  }
  ctx.add(MeshBuilder.CreateTorus(`zedRing_${uid}`, { diameter: 0.24, thickness: 0.045, tessellation: 12 }, scene), orbitNode, redGlow);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, orbitNode,
    motionStyle: 'agile', headHeight: 2.2, muzzleOffset: new Vector3(0, 1.32, 0.65), baseHoverY: 0, baseScale: 1.15, label: '影流之主·劫',
  };
}

/** 4. JINX (暴走萝莉·金克丝) — Twin floor-length electric-blue braids, Pow-Pow rotating minigun & Fishbones shark rocket launcher! */
export function buildJinxRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'jinx',
    torsoType: 'athleticFemale',
    armorHex: '#231c30',
    trimHex: '#d8a642',
    clothHex: '#c92278',
    skinHex: '#f4d9ce',
    eyeHex: '#ff3ea8',
    browHex: '#1888cc',
    smile: true,
  });
  const blueHair = ctx.pbr('jinxHair', '#22b8f5', { metallic: 0.14, roughness: 0.4 });
  const steel = ctx.pbr('jinxSteel', '#5c6678', { metallic: 0.78, roughness: 0.3 });
  const neonPink = ctx.glow('jinxNeon', '#ff3ea8');

  // Bullet bandolier across chest
  const band = ctx.add(MeshBuilder.CreateTorus(`jinxBand_${uid}`, { diameter: 0.56, thickness: 0.05, tessellation: 16 }, scene), b.torsoNode, b.trim);
  band.position.set(0, 0.48, 0);
  band.rotation.z = 0.72;

  // Iconic Floor-Length Twin Electric-Blue Braids with brass cuffs!
  ctx.add(MeshBuilder.CreateSphere(`jinxCap_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.45 }, scene), b.headNode, blueHair).position.set(0, 0.28, -0.04);
  for (const s of [-1, 1] as const) {
    buildTaperedCurve(ctx, b.headNode, `jinxBraid_${s}`, [new Vector3(s * 0.22, 0.2, -0.14), new Vector3(s * 0.34, -0.22, -0.26), new Vector3(s * 0.42, -0.78, -0.34), new Vector3(s * 0.44, -1.16, -0.32)], 0.085, 0.04, blueHair);
    ctx.add(MeshBuilder.CreateCylinder(`jinxCuff_${s}_${uid}`, { diameter: 0.12, height: 0.09, tessellation: 8 }, scene), b.headNode, b.trim).position.set(s * 0.43, -1.04, -0.33);
  }

  // Right Hand: Pow-Pow 3-Barrel Minigun
  const pow = new TransformNode(`jinxPow_${uid}`, scene);
  pow.parent = b.right.handSocket;
  pow.position.set(0.06, -0.05, 0.26);
  ctx.add(MeshBuilder.CreateCylinder(`jinxGB_${uid}`, { diameter: 0.24, height: 0.42, tessellation: 10 }, scene), pow, steel).rotation.x = Math.PI * 0.5;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const br = ctx.add(MeshBuilder.CreateCylinder(`jinxBr_${i}_${uid}`, { diameter: 0.055, height: 0.66, tessellation: 8 }, scene), pow, b.trim);
    br.rotation.x = Math.PI * 0.5;
    br.position.set(Math.cos(a) * 0.065, Math.sin(a) * 0.065, 0.38);
  }
  // Left Hand: Fishbones Shark-Head Rocket Launcher!
  const shark = new TransformNode(`jinxShark_${uid}`, scene);
  shark.parent = b.left.handSocket;
  shark.position.set(-0.08, 0.1, 0.18);
  ctx.add(MeshBuilder.CreateCylinder(`jinxTube_${uid}`, { diameterTop: 0.3, diameterBottom: 0.22, height: 1.0, tessellation: 12 }, scene), shark, steel).rotation.x = Math.PI * 0.5;
  ctx.add(MeshBuilder.CreateBox(`jinxFin_${uid}`, { width: 0.05, height: 0.24, depth: 0.28 }, scene), shark, b.cloth).position.set(0, 0.2, 0.06);
  const maw = ctx.add(MeshBuilder.CreateCylinder(`jinxMaw_${uid}`, { diameter: 0.24, height: 0.16, tessellation: 10 }, scene), shark, neonPink);
  maw.rotation.x = Math.PI * 0.5;
  maw.position.set(0, 0, 0.48);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'agile', headHeight: 2.1, muzzleOffset: new Vector3(0.32, 1.24, 0.96), baseHoverY: 0, baseScale: 1.12, label: '暴走萝莉·金克丝',
  };
}

/** 5. JHIN (戏命师·烬) — Porcelain opera mask, asymmetrical golden right shoulder cannon-pack & ornate Whisper sniper-revolver */
export function buildJhinRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'jhin',
    torsoType: 'heroicMale',
    armorHex: '#ebe4d8',
    trimHex: '#e6bd5c',
    clothHex: '#8c1a2e',
    skinHex: '#f2ece2',
    eyeHex: '#ff2e48',
    browHex: '#22222c',
    maskCovered: true,
    cape: true,
    pauldronScale: 0.82,
  });
  const eyeGlow = ctx.glow('jhinEye', '#ff3850');
  const cowl = ctx.pbr('jhinCowl', '#242230', { metallic: 0.2, roughness: 0.56 });

  // Iconic Asymmetrical Right-Shoulder Golden Cannon Hump!
  ctx.add(MeshBuilder.CreateSphere(`jhinHump_${uid}`, { diameterX: 0.48, diameterY: 0.46, diameterZ: 0.44 }, scene), b.torsoNode, b.trim).position.set(0.36, 0.86, -0.06);
  ctx.add(MeshBuilder.CreateSphere(`jhinHCore_${uid}`, { diameter: 0.18 }, scene), b.torsoNode, eyeGlow).position.set(0.4, 0.9, 0.14);
  // White Porcelain Opera Mask + Cowl Hood
  ctx.add(MeshBuilder.CreateSphere(`jhinHood_${uid}`, { diameterX: 0.5, diameterY: 0.48, diameterZ: 0.5 }, scene), b.headNode, cowl).position.set(0, 0.24, -0.08);
  ctx.add(MeshBuilder.CreateBox(`jhinMaskTrim_${uid}`, { width: 0.045, height: 0.3, depth: 0.08 }, scene), b.headNode, b.trim).position.set(0.02, 0.22, 0.22);

  // Whisper Long-Barrel Sniper-Revolver
  const whisper = new TransformNode(`jhinWh_${uid}`, scene);
  whisper.parent = b.right.handSocket;
  whisper.position.set(0, -0.06, 0.34);
  ctx.add(MeshBuilder.CreateBox(`jhinRec_${uid}`, { width: 0.12, height: 0.18, depth: 0.44 }, scene), whisper, b.trim).position.set(0, 0.04, 0);
  const brl = ctx.add(MeshBuilder.CreateCylinder(`jhinBrl_${uid}`, { diameterTop: 0.07, diameterBottom: 0.09, height: 1.12, tessellation: 10 }, scene), whisper, b.armor);
  brl.rotation.x = Math.PI * 0.5;
  brl.position.set(0, 0.08, 0.58);
  const muz = ctx.add(MeshBuilder.CreateCylinder(`jhinMuz_${uid}`, { diameter: 0.11, height: 0.15, tessellation: 10 }, scene), whisper, eyeGlow);
  muz.rotation.x = Math.PI * 0.5;
  muz.position.set(0, 0.08, 1.14);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'agile', headHeight: 2.22, muzzleOffset: new Vector3(0.38, 1.28, 1.2), baseHoverY: 0, baseScale: 1.16, label: '戏命师·烬',
  };
}

/** 6. AHRI (九尾妖狐·阿狸) — Ionian white-crimson kimono, pointed fox ears, 9 fanned luminous white fox tails & floating Cyan Spirit Orb! */
export function buildAhriRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'ahri',
    torsoType: 'athleticFemale',
    armorHex: '#f6f2ec',
    trimHex: '#f0c452',
    clothHex: '#c41e3a',
    skinHex: '#f8d8c6',
    eyeHex: '#f5c042',
    browHex: '#1e1624',
    smile: true,
    textureKind: 'cloth',
  });
  const darkHair = ctx.pbr('ahriHair', '#1e1624', { metallic: 0.12, roughness: 0.46 });
  const tailFur = ctx.pbr('ahriTail', '#eef4ff', { metallic: 0.06, roughness: 0.42, emissiveHex: '#5ac8f5', emissiveScale: 0.25, textureKind: 'fur' });
  const orbGlow = ctx.glow('ahriOrb', '#66f2ff');

  ctx.add(MeshBuilder.CreateCylinder(`ahriSk_${uid}`, { diameterTop: 0.4, diameterBottom: 0.72, height: 0.44, tessellation: 14 }, scene), b.torsoNode, b.cloth).position.set(0, -0.05, 0);
  ctx.add(MeshBuilder.CreateSphere(`ahriCap_${uid}`, { diameterX: 0.48, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, darkHair).position.set(0, 0.28, -0.05);
  // Iconic Pointed Fox Ears!
  for (const s of [-1, 1] as const) {
    const ear = ctx.add(MeshBuilder.CreateCylinder(`ahriEar_${s}_${uid}`, { diameterTop: 0.015, diameterBottom: 0.13, height: 0.28, tessellation: 6 }, scene), b.headNode, darkHair);
    ear.position.set(s * 0.17, 0.48, 0.02);
    ear.rotation.z = -s * 0.24;
  }
  // Iconic 9 Fanned Graceful Fox Tails!
  const tailNode = new TransformNode(`ahriTails_${uid}`, scene);
  tailNode.parent = b.torsoNode;
  tailNode.position.set(0, 0.14, -0.22);
  for (let i = 0; i < 9; i++) {
    const frac = (i - 4) / 4;
    const ang = frac * 1.18;
    const t = ctx.add(MeshBuilder.CreateSphere(`ahriT_${i}_${uid}`, { diameterX: 0.19, diameterY: 0.78, diameterZ: 0.22 }, scene), tailNode, tailFur);
    t.position.set(Math.sin(ang) * 0.46, 0.18 + (1 - Math.abs(frac)) * 0.26, -0.36 - (1 - Math.abs(frac)) * 0.18);
    t.rotation.z = -ang * 0.85;
    t.rotation.x = 0.56;
  }
  // Levitating Spirit Fox-Fire Orb!
  const orbitNode = new TransformNode(`ahriOrbN_${uid}`, scene);
  orbitNode.parent = b.right.handSocket;
  orbitNode.position.set(0.08, 0.1, 0.28);
  ctx.add(MeshBuilder.CreateSphere(`ahriSpOrb_${uid}`, { diameter: 0.36 }, scene), orbitNode, orbGlow);
  ctx.add(MeshBuilder.CreateTorus(`ahriOrbR_${uid}`, { diameter: 0.46, thickness: 0.03, tessellation: 16 }, scene), orbitNode, b.trim);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, tailNode, orbitNode,
    motionStyle: 'caster', headHeight: 2.15, muzzleOffset: new Vector3(0.32, 1.32, 0.72), baseHoverY: 0, baseScale: 1.14, label: '九尾妖狐·阿狸',
  };
}

/** 7. SEJUANI (北地之怒·瑟庄妮) — Freljord wolf-fur mantle, twin-horned Viking frost helm, True-Ice chain-flail & frosted shield */
export function buildSejuaniRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'sej',
    torsoType: 'heroicMale',
    armorHex: '#4a6484',
    trimHex: '#dfd6c2',
    clothHex: '#383034',
    skinHex: '#efd0be',
    eyeHex: '#7ef0ff',
    browHex: '#d8e4f0',
    fierceBrows: true,
    cape: true,
    pauldronScale: 1.12,
  });
  const fur = ctx.pbr('sejFur', '#383034', { metallic: 0.04, roughness: 0.86, textureKind: 'fur' });
  const trueIce = ctx.glow('sejIce', '#66e4ff');

  ctx.add(MeshBuilder.CreateTorus(`sejMantle_${uid}`, { diameter: 0.82, thickness: 0.22, tessellation: 14 }, scene), b.torsoNode, fur).position.set(0, 0.76, -0.02);
  ctx.add(MeshBuilder.CreateSphere(`sejHelm_${uid}`, { diameterX: 0.48, diameterY: 0.36, diameterZ: 0.48 }, scene), b.headNode, b.armor).position.set(0, 0.3, -0.02);
  for (const s of [-1, 1] as const) {
    buildTaperedCurve(ctx, b.headNode, `sejHorn_${s}`, [new Vector3(s * 0.22, 0.34, 0), new Vector3(s * 0.42, 0.5, -0.04), new Vector3(s * 0.48, 0.72, 0.04)], 0.075, 0.02, b.trim);
  }
  // Right Hand: True-Ice Spiked Flail
  const flail = new TransformNode(`sejFlail_${uid}`, scene);
  flail.parent = b.right.handSocket;
  const h = ctx.add(MeshBuilder.CreateCylinder(`sejH_${uid}`, { diameter: 0.08, height: 0.65, tessellation: 8 }, scene), flail, fur);
  h.position.set(0, 0.22, 0.14);
  h.rotation.x = 0.45;
  ctx.add(MeshBuilder.CreatePolyhedron(`sejBall_${uid}`, { type: 1, size: 0.3 }, scene), flail, trueIce).position.set(0, 0.68, 0.5);
  // Left Hand: Frost Tusk Shield
  const sh = ctx.add(MeshBuilder.CreateCylinder(`sejSh_${uid}`, { diameter: 0.72, height: 0.11, tessellation: 12 }, scene), b.left.handSocket, b.armor);
  sh.rotation.x = Math.PI * 0.5;
  sh.position.set(-0.08, 0.04, 0.16);
  ctx.add(MeshBuilder.CreateCylinder(`sejShC_${uid}`, { diameter: 0.3, height: 0.15, tessellation: 8 }, scene), sh, trueIce);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'paladin', headHeight: 2.24, muzzleOffset: new Vector3(0.32, 1.35, 0.72), baseHoverY: 0, baseScale: 1.18, label: '北地之怒·瑟庄妮',
  };
}

/** 8. RIVEN (放逐之刃·锐雯) — Spiky white hair, oversized asymmetrical left Noxian pauldron & Shattered Emerald Runeblade with floating fragments! */
export function buildRivenRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'riven',
    torsoType: 'athleticFemale',
    armorHex: '#3c484c',
    trimHex: '#7c8a96',
    clothHex: '#5c4130',
    skinHex: '#f4d4be',
    eyeHex: '#a04258',
    browHex: '#d8e4f0',
    fierceBrows: true,
    cape: true,
  });
  const whiteHair = ctx.pbr('rivHair', '#eef4fa', { metallic: 0.1, roughness: 0.45 });
  const jadeGlow = ctx.glow('rivJade', '#36ff9a');

  // Spiky white anime warrior hair
  ctx.add(MeshBuilder.CreateSphere(`rivCap_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, whiteHair).position.set(0, 0.28, -0.04);
  for (let i = -2; i <= 2; i++) {
    const sp = ctx.add(MeshBuilder.CreateCylinder(`rivSp_${i}_${uid}`, { diameterTop: 0.015, diameterBottom: 0.11, height: 0.32, tessellation: 6 }, scene), b.headNode, whiteHair);
    sp.position.set(i * 0.1, 0.42, -0.14);
    sp.rotation.set(-0.55, 0, -i * 0.22);
  }
  // Oversized Asymmetrical Left Noxian Shoulder Pauldron!
  ctx.add(MeshBuilder.CreateSphere(`rivPauld_${uid}`, { diameterX: 0.54, diameterY: 0.44, diameterZ: 0.48 }, scene), b.left.shoulder, b.trim).position.set(-0.1, 0.1, 0);
  // Iconic Shattered Emerald Runeblade + Floating Runic Fragments!
  const sword = buildHeroicSword(ctx, b.right.handSocket, { bladeLength: 1.48, bladeWidth: 0.28, bladeMat: b.trim, hiltMat: b.cloth, coreMat: jadeGlow });
  sword.rotation.x = Math.PI * 0.44;
  for (let i = 0; i < 3; i++) {
    const f = ctx.add(MeshBuilder.CreateBox(`rivFrag_${i}_${uid}`, { width: 0.15 - i * 0.025, height: 0.24, depth: 0.05 }, scene), sword, jadeGlow);
    f.position.set((i % 2 === 0 ? 1 : -1) * 0.12, 0.72 + i * 0.3, 0.02);
    f.rotation.z = i % 2 === 0 ? -0.18 : 0.18;
  }

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'agile', headHeight: 2.15, muzzleOffset: new Vector3(0.36, 1.28, 0.78), baseHoverY: 0, baseScale: 1.15, label: '放逐之刃·锐雯',
  };
}

/** 9. APHELIOS (残月之肃·厄斐琉斯) — Lunari midnight cloak, floating glowing Crescent Moon Halo & dual lunar weapons (Calibrum + Severum)! */
export function buildApheliosRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'aph',
    torsoType: 'heroicMale',
    armorHex: '#1a203c',
    trimHex: '#c8daf4',
    clothHex: '#121830',
    skinHex: '#edd8ce',
    eyeHex: '#66f0ff',
    browHex: '#141624',
    cape: true,
    pauldronScale: 0.78,
  });
  const darkHair = ctx.pbr('aphHair', '#141624', { metallic: 0.14, roughness: 0.46 });
  const moonCyan = ctx.glow('aphMoon', '#5cf2ff');
  const sevRed = ctx.glow('aphRed', '#ff3b6b');

  ctx.add(MeshBuilder.CreateTorus(`aphScarf_${uid}`, { diameter: 0.48, thickness: 0.12, tessellation: 14 }, scene), b.torsoNode, b.armor).position.set(0, 0.82, 0.02);
  ctx.add(MeshBuilder.CreateSphere(`aphHair_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, darkHair).position.set(0, 0.28, -0.04);
  // Iconic Floating Luminous Crescent Moon Halo behind back!
  const orbitNode = new TransformNode(`aphHalo_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.94, -0.36);
  ctx.add(MeshBuilder.CreateTorus(`aphCresc_${uid}`, { diameter: 0.88, thickness: 0.06, tessellation: 20 }, scene), orbitNode, moonCyan).scaling.set(1, 1, 0.45);
  // Calibrum (Cyan Lunar Rifle) + Severum (Crimson Scythe-Pistol)
  const cal = ctx.add(MeshBuilder.CreateCylinder(`aphCal_${uid}`, { diameterTop: 0.055, diameterBottom: 0.095, height: 1.04, tessellation: 10 }, scene), b.right.handSocket, moonCyan);
  cal.rotation.x = Math.PI * 0.5;
  cal.position.set(0, 0.02, 0.46);
  const sev = ctx.add(MeshBuilder.CreateTorus(`aphSev_${uid}`, { diameter: 0.44, thickness: 0.065, tessellation: 12 }, scene), b.left.handSocket, sevRed);
  sev.position.set(-0.04, -0.02, 0.24);
  sev.rotation.y = Math.PI * 0.5;

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, orbitNode,
    motionStyle: 'agile', headHeight: 2.2, muzzleOffset: new Vector3(0.32, 1.28, 0.98), baseHoverY: 0, baseScale: 1.15, label: '残月之肃·厄斐琉斯',
  };
}

/** 10. AKALI (离群之刺·阿卡丽) — Iconic towering swept ninja ponytail, green cloth face-mask, curved jade Kama & Kunai! */
export function buildAkaliRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'akali',
    torsoType: 'athleticFemale',
    armorHex: '#1c6b48',
    trimHex: '#b8cad6',
    clothHex: '#1c2026',
    skinHex: '#f2cfb8',
    eyeHex: '#50ff9e',
    browHex: '#17191f',
    fierceBrows: true,
    maskCovered: true,
  });
  const hair = ctx.pbr('akHair', '#17191f', { metallic: 0.14, roughness: 0.48 });
  const jadeGlow = ctx.glow('akJade', '#36ff8c');

  // Green ninja face mask & Iconic Towering Swept Ninja Ponytail!
  ctx.add(MeshBuilder.CreateBox(`akMask_${uid}`, { width: 0.28, height: 0.16, depth: 0.18 }, scene), b.headNode, b.armor).position.set(0, 0.14, 0.15);
  ctx.add(MeshBuilder.CreateSphere(`akCap_${uid}`, { diameterX: 0.46, diameterY: 0.34, diameterZ: 0.44 }, scene), b.headNode, hair).position.set(0, 0.28, -0.04);
  buildTaperedCurve(ctx, b.headNode, 'akTail', [new Vector3(0, 0.38, -0.14), new Vector3(0, 0.66, -0.28), new Vector3(0, 0.86, -0.52)], 0.11, 0.025, hair);
  // Right Hand: Curved Jade Kama Sickle
  const kama = new TransformNode(`akKama_${uid}`, scene);
  kama.parent = b.right.handSocket;
  ctx.add(MeshBuilder.CreateCylinder(`akKSh_${uid}`, { diameter: 0.06, height: 0.56, tessellation: 8 }, scene), kama, b.cloth).position.set(0, 0.2, 0.1);
  ctx.add(MeshBuilder.CreateBox(`akKBl_${uid}`, { width: 0.055, height: 0.13, depth: 0.46 }, scene), kama, jadeGlow).position.set(0, 0.46, 0.3);
  // Left Hand: Throwing Kunai
  const kunai = ctx.add(MeshBuilder.CreateCylinder(`akKun_${uid}`, { diameterTop: 0.015, diameterBottom: 0.12, height: 0.46, tessellation: 4 }, scene), b.left.handSocket, b.trim);
  kunai.rotation.x = Math.PI * 0.5;
  kunai.position.set(0, -0.02, 0.22);

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'agile', headHeight: 2.15, muzzleOffset: new Vector3(0, 1.28, 0.62), baseHoverY: 0, baseScale: 1.13, label: '离群之刺·阿卡丽',
  };
}

/** 11. NASUS (沙漠死神·内瑟斯) — Sculpted Egyptian Anubis jackal head, tall jackal ears, gold-lapis Pharaoh Nemes & towering crescent halberd! */
export function buildNasusRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'nasus',
    torsoType: 'muscularBrawler',
    armorHex: '#231e2c',
    trimHex: '#ebb948',
    clothHex: '#1a4a8a',
    skinHex: '#231e2c',
    eyeHex: '#a464ff',
    browHex: '#ebb948',
    cape: true,
    pauldronScale: 1.22,
    textureKind: 'fur',
  });
  const violetGlow = ctx.glow('nasGlow', '#a464ff');

  // Royal Shuriman Pharaoh Collar & Lapis Tabard
  ctx.add(MeshBuilder.CreateCylinder(`nasCol_${uid}`, { diameterTop: 0.54, diameterBottom: 0.88, height: 0.24, tessellation: 14 }, scene), b.torsoNode, b.trim).position.set(0, 0.78, 0);
  // Sculpted Egyptian Anubis Jackal Snout + Tall Pointed Jackal Ears + Golden Nemes Flaps!
  ctx.add(MeshBuilder.CreateBox(`nasSn_${uid}`, { width: 0.22, height: 0.19, depth: 0.36 }, scene), b.headNode, b.armor).position.set(0, 0.16, 0.26);
  for (const s of [-1, 1] as const) {
    const ear = ctx.add(MeshBuilder.CreateCylinder(`nasEar_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.48, tessellation: 6 }, scene), b.headNode, b.armor);
    ear.position.set(s * 0.15, 0.56, -0.02);
    ear.rotation.z = -s * 0.12;
    const flap = ctx.add(MeshBuilder.CreateBox(`nasFlap_${s}_${uid}`, { width: 0.15, height: 0.48, depth: 0.2 }, scene), b.headNode, b.trim);
    flap.position.set(s * 0.24, 0.14, 0.02);
    flap.rotation.z = -s * 0.14;
  }
  // Towering Golden Shuriman Crescent Halberd
  const pole = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'halberd', shaftLen: 1.98, shaftMat: b.trim, headMat: b.trim, glowMat: violetGlow });
  pole.rotation.x = Math.PI * 0.45;

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'paladin', headHeight: 2.42, muzzleOffset: new Vector3(0.4, 1.44, 0.8), baseHoverY: 0, baseScale: 1.2, label: '沙漠死神·内瑟斯',
  };
}

/** 12. AZIR (沙漠皇帝·阿兹尔) — Sculpted golden Horus falcon head, floating spinning Sun Disc Halo & majestic Shuriman solar scepter! */
export function buildAzirRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'azir',
    torsoType: 'heroicMale',
    armorHex: '#f5c644',
    trimHex: '#d49a28',
    clothHex: '#9e1c28',
    skinHex: '#f5c644',
    eyeHex: '#ffe066',
    browHex: '#8c5e22',
    maskCovered: true,
    cape: true,
    pauldronScale: 1.15,
  });
  const sunGlow = ctx.glow('azirSun', '#ffe066');

  // Sculpted Golden Falcon Beak + Pharaoh Sun Crest
  const beak = ctx.add(MeshBuilder.CreateCylinder(`azBk_${uid}`, { diameterTop: 0.02, diameterBottom: 0.15, height: 0.28, tessellation: 6 }, scene), b.headNode, b.armor);
  beak.position.set(0, 0.18, 0.26);
  beak.rotation.x = Math.PI * 0.56;
  ctx.add(MeshBuilder.CreateBox(`azCr_${uid}`, { width: 0.1, height: 0.46, depth: 0.36 }, scene), b.headNode, b.armor).position.set(0, 0.5, -0.04);
  ctx.add(MeshBuilder.CreateSphere(`azCrS_${uid}`, { diameter: 0.16 }, scene), b.headNode, sunGlow).position.set(0, 0.56, 0.08);

  // Iconic Floating Spinning Shuriman Sun-Disc Halo behind his back!
  const orbitNode = new TransformNode(`azDisc_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.96, -0.44);
  ctx.add(MeshBuilder.CreateTorus(`azRing_${uid}`, { diameter: 1.06, thickness: 0.08, tessellation: 20 }, scene), orbitNode, b.armor);
  ctx.add(MeshBuilder.CreateSphere(`azCore_${uid}`, { diameter: 0.28 }, scene), orbitNode, sunGlow);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = ctx.add(MeshBuilder.CreateBox(`azRay_${i}_${uid}`, { width: 0.075, height: 0.26, depth: 0.045 }, scene), orbitNode, sunGlow);
    r.position.set(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0);
    r.rotation.z = a - Math.PI * 0.5;
  }

  // Imperial Sun Scepter
  const scepter = buildHeroicStaff(ctx, b.right.handSocket, { shaftLen: 1.88, shaftMat: b.armor, trimMat: b.trim, glowMat: sunGlow });
  scepter.rotation.x = Math.PI * 0.44;

  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode,
    leftArm: b.left.shoulder, rightArm: b.right.shoulder, leftForearm: b.left.forearm, rightForearm: b.right.forearm,
    leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, orbitNode,
    motionStyle: 'levitating', headHeight: 2.38, muzzleOffset: new Vector3(0.4, 1.5, 0.8), baseHoverY: 0.08, baseScale: 1.16, label: '沙漠皇帝·阿兹尔',
  };
}
