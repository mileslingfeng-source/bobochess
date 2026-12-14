import { MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  buildArticulatedArm,
  buildArticulatedLeg,
  buildFlowingCape,
  buildHeroicBow,
  buildHeroicPolearm,
  buildHeroicStaff,
  buildHeroicSword,
  buildSculptedHead,
  buildSculptedTorso,
  buildTaperedCurve,
  type BespokeChampionRig,
  type SculptContext,
} from './sculptKit';

// Shared helper to avoid boilerplate on standard humanoid skeletons while giving EVERY champion 100% unique silhouette, hair, headgear, backpiece & weapon!
function buildHumanoidBase(
  ctx: SculptContext,
  opts: {
    prefix: string;
    torsoType: 'heroicMale' | 'muscularBrawler' | 'athleticFemale' | 'petiteYordle' | 'petiteGirl';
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
    hoverY?: number;
    cape?: boolean;
  },
) {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`${opts.prefix}Body_${uid}`, scene);
  const armor = ctx.pbr(`${opts.prefix}Arm`, opts.armorHex, { metallic: 0.55, roughness: 0.34, textureKind: 'armor' });
  const trim = ctx.pbr(`${opts.prefix}Trim`, opts.trimHex, { metallic: 0.85, roughness: 0.22 });
  const cloth = ctx.pbr(`${opts.prefix}Cloth`, opts.clothHex, { metallic: 0.1, roughness: 0.62, textureKind: 'cloth' });
  const skin = ctx.pbr(`${opts.prefix}Skin`, opts.skinHex, { metallic: 0.03, roughness: 0.58 });
  const boot = ctx.pbr(`${opts.prefix}Boot`, opts.bootHex ?? opts.armorHex, { metallic: 0.45, roughness: 0.38 });

  const isYordle = opts.torsoType === 'petiteYordle' || opts.torsoType === 'petiteGirl';
  const isFemale = opts.torsoType === 'athleticFemale';
  const hipY = isYordle ? 0.54 : isFemale ? 0.82 : 0.78;

  const torsoNode = new TransformNode(`${opts.prefix}Torso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, hipY, 0);
  buildSculptedTorso(ctx, torsoNode, opts.torsoType, armor, cloth, trim);

  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: opts.skinHex,
    eyeHex: opts.eyeHex,
    browHex: opts.browHex,
    yordle: isYordle,
    fierceBrows: opts.fierceBrows,
    smile: opts.smile,
    maskCovered: opts.maskCovered,
    scale: isYordle ? 1.04 : isFemale ? 0.96 : 1.0,
  });
  headNode.position.set(0, isYordle ? 0.63 : isFemale ? 0.82 : 0.88, 0.02);

  const shX = isYordle ? 0.33 : isFemale ? 0.35 : opts.torsoType === 'muscularBrawler' ? 0.49 : 0.45;
  const shY = isYordle ? 0.5 : isFemale ? 0.64 : 0.68;
  const armLen = isYordle ? 0.24 : isFemale ? 0.33 : 0.38;
  const armThick = isYordle ? 0.13 : isFemale ? 0.135 : opts.torsoType === 'muscularBrawler' ? 0.22 : 0.19;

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

  const legX = isYordle ? 0.14 : isFemale ? 0.14 : 0.19;
  const thighLen = isYordle ? 0.26 : isFemale ? 0.4 : 0.38;
  const shinLen = isYordle ? 0.28 : isFemale ? 0.42 : 0.4;
  const legThick = isYordle ? 0.15 : isFemale ? 0.15 : 0.21;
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
        length: isYordle ? 0.62 : 1.0,
        mainMat: cloth,
        trimMat: trim,
      })
    : undefined;

  return { bodyGroup, torsoNode, headNode, left, right, leftLeg, rightLeg, capeNode, armor, trim, cloth, skin };
}

/** 1. ASHE (寒冰射手·艾希) — White hair, frost-blue royal cloak, ice crown & glowing True Ice crystal bow */
export function buildAsheRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'ashe', torsoType: 'athleticFemale', armorHex: '#25589c', trimHex: '#e6c868', clothHex: '#193566',
    skinHex: '#f5d2be', eyeHex: '#66ecff', browHex: '#dbe8f8', cape: true, pauldronScale: 0.75,
  });
  const hair = ctx.pbr('asHair', '#eef6ff', { metallic: 0.12, roughness: 0.38 });
  const iceGlow = ctx.glow('asIce', '#6bf0ff');
  ctx.add(MeshBuilder.CreateSphere(`asH_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46 }, scene), b.headNode, hair).position.set(0, 0.3, -0.05);
  // Frost hood & crystalline tiara
  ctx.add(MeshBuilder.CreateCylinder(`asCr_${uid}`, { diameterTop: 0.02, diameterBottom: 0.18, height: 0.24, tessellation: 4 }, scene), b.headNode, iceGlow).position.set(0, 0.48, 0.16);
  // Crystal frost bow in left hand
  b.left.shoulder.rotation.set(-0.95, 0.25, -0.1);
  b.right.shoulder.rotation.set(-0.75, -0.25, 0.18);
  const bow = buildHeroicBow(ctx, b.left.handSocket, { bowMat: ctx.pbr('asBow', '#56d4ff', { metallic: 0.4, roughness: 0.16, emissiveHex: '#48d8ff', emissiveScale: 0.35 }), glowMat: iceGlow, scale: 1.05 });
  bow.rotation.set(0.95, 0, 0);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'agile', headHeight: 2.12, muzzleOffset: new Vector3(0, 1.32, 0.85), baseHoverY: 0, baseScale: 1.14, label: '寒冰射手·艾希',
  };
}

/** 2. DARIUS (诺克萨斯之手·德莱厄斯) — Heavy dark-iron crimson plate, huge spiked pauldrons & colossal Noxian Guillotine Axe */
export function buildDariusRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'darius', torsoType: 'muscularBrawler', armorHex: '#3c252b', trimHex: '#b8323e', clothHex: '#6b1622',
    skinHex: '#e6b292', eyeHex: '#ff5260', browHex: '#241818', fierceBrows: true, cape: true, pauldronScale: 1.48,
  });
  const hair = ctx.pbr('daHair', '#221818', { metallic: 0.06, roughness: 0.55 });
  const iron = ctx.pbr('daIron', '#4a5260', { metallic: 0.88, roughness: 0.24, textureKind: 'armor' });
  const bloodGlow = ctx.glow('daGlow', '#ff3044');
  ctx.add(MeshBuilder.CreateSphere(`daH_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, hair).position.set(0, 0.32, -0.04);
  // Iconic spiked Noxian collar & shoulder blades
  for (const s of [-1, 1]) {
    const sp = ctx.add(MeshBuilder.CreateCylinder(`daSp_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.36, tessellation: 4 }, scene), s < 0 ? b.left.shoulder : b.right.shoulder, iron);
    sp.position.set(s * 0.18, 0.26, 0);
    sp.rotation.z = -s * 0.42;
  }
  b.right.shoulder.rotation.set(-0.46, 0.12, 0.28);
  b.left.shoulder.rotation.set(-0.24, 0, -0.2);
  const axe = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'axe', shaftLen: 1.65, shaftMat: iron, headMat: b.trim, glowMat: bloodGlow });
  axe.rotation.set(Math.PI * 0.44, 0, -0.16);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'paladin', headHeight: 2.18, muzzleOffset: new Vector3(0, 1.3, 0.8), baseHoverY: 0, baseScale: 1.18, label: '诺克萨斯之手·德莱厄斯',
  };
}

/** 3. LULU (仙灵女巫·璐璐) — Adorable purple Yordle, HUGE crooked witch hat, spiral staff & orbiting glowing Pix fairy! */
export function buildLuluRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'lulu', torsoType: 'petiteGirl', armorHex: '#7d34b8', trimHex: '#f5b848', clothHex: '#d948a8',
    skinHex: '#c8a2f5', eyeHex: '#ffe266', browHex: '#6e289e', smile: true,
  });
  const hatMat = ctx.pbr('luHat', '#5a228c', { metallic: 0.14, roughness: 0.5 });
  const pixGlow = ctx.glow('luPix', '#ff94ff');
  const wandGlow = ctx.glow('luWand', '#6effd2');
  // Giant iconic crooked wizard hat!
  const brim = ctx.add(MeshBuilder.CreateCylinder(`luBrim_${uid}`, { diameter: 0.94, height: 0.06, tessellation: 16 }, scene), b.headNode, hatMat);
  brim.position.set(0, 0.46, 0);
  buildTaperedCurve(ctx, b.headNode, 'luluHatTip', [new Vector3(0, 0.46, 0), new Vector3(0.08, 0.82, -0.06), new Vector3(0.28, 1.05, -0.18)], 0.24, 0.03, hatMat, 10);
  // Orbiting glowing Pix fairy companion!
  const orbitNode = new TransformNode(`luPixOrb_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.72, 0);
  const pix = ctx.add(MeshBuilder.CreateSphere(`luPixB_${uid}`, { diameter: 0.22 }, scene), orbitNode, pixGlow);
  pix.position.set(0.68, 0.2, 0);
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateBox(`luPixW_${s}_${uid}`, { width: 0.24, height: 0.12, depth: 0.02 }, scene), orbitNode, wandGlow).position.set(0.68 + s * 0.14, 0.26, -0.05);
  }
  b.right.shoulder.rotation.set(-0.56, 0, 0.2);
  const st = buildHeroicStaff(ctx, b.right.handSocket, { shaftLen: 1.28, shaftMat: b.trim, trimMat: hatMat, glowMat: wandGlow });
  st.rotation.set(0.55, 0, 0);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, orbitNode,
    motionStyle: 'caster', headHeight: 1.88, muzzleOffset: new Vector3(0, 1.1, 0.65), baseHoverY: 0, baseScale: 1.08, label: '仙灵女巫·璐璐',
  };
}

/** 4. BLITZCRANK (蒸汽机器人·布里茨) — Pure Brass & Steam-Iron Automaton with glowing visor eye, twin steam chimneys & giant Rocket Grab Fist! */
export function buildBlitzcrankRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`blitzBody_${uid}`, scene);
  const brass = ctx.pbr('blBrass', '#e6ad32', { metallic: 0.86, roughness: 0.24, textureKind: 'armor' });
  const iron = ctx.pbr('blIron', '#2d3748', { metallic: 0.8, roughness: 0.32 });
  const cyanCore = ctx.glow('blCyan', '#48f2ff');
  const torsoNode = new TransformNode(`blTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.72, 0);
  // Barrel brass automaton hull + glowing steam reactor core
  ctx.add(MeshBuilder.CreateCylinder(`blHull_${uid}`, { diameterTop: 0.96, diameterBottom: 0.68, height: 0.92, tessellation: 12 }, scene), torsoNode, brass).position.set(0, 0.48, 0);
  ctx.add(MeshBuilder.CreateSphere(`blCore_${uid}`, { diameter: 0.34 }, scene), torsoNode, cyanCore).position.set(0, 0.52, 0.42);
  // Twin back steam exhaust smokestacks!
  for (const s of [-1, 1]) {
    const stack = ctx.add(MeshBuilder.CreateCylinder(`blStk_${s}_${uid}`, { diameterTop: 0.18, diameterBottom: 0.14, height: 0.64, tessellation: 10 }, scene), torsoNode, iron);
    stack.position.set(s * 0.26, 0.96, -0.34);
    stack.rotation.x = -0.22;
  }
  const headNode = new TransformNode(`blHead_${uid}`, scene);
  headNode.parent = torsoNode;
  headNode.position.set(0, 0.96, 0.04);
  ctx.add(MeshBuilder.CreateBox(`blHD_${uid}`, { width: 0.46, height: 0.34, depth: 0.42 }, scene), headNode, brass).position.y = 0.16;
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateSphere(`blEye_${s}_${uid}`, { diameter: 0.11 }, scene), headNode, cyanCore).position.set(s * 0.11, 0.18, 0.22);
  }
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.58, 0.66, 0), upperLen: 0.38, foreLen: 0.38, thickness: 0.24, upperMat: iron, foreMat: brass, handMat: brass, pauldronMat: brass, pauldronScale: 1.15,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.58, 0.66, 0), upperLen: 0.38, foreLen: 0.42, thickness: 0.28, upperMat: iron, foreMat: brass, handMat: cyanCore, pauldronMat: brass, pauldronScale: 1.2,
  });
  // Giant overscaled Rocket Grab Fist on right hand!
  ctx.add(MeshBuilder.CreateBox(`blFist_${uid}`, { width: 0.44, height: 0.46, depth: 0.44 }, scene), right.handSocket, brass).position.set(0, -0.1, 0.08);
  right.shoulder.rotation.set(-0.52, -0.1, 0.18);
  left.shoulder.rotation.set(-0.28, 0.1, -0.18);
  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, { hipPos: new Vector3(-0.24, 0.72, 0), thighLen: 0.34, shinLen: 0.38, thickness: 0.24, thighMat: iron, bootMat: brass });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, { hipPos: new Vector3(0.24, 0.72, 0), thighLen: 0.34, shinLen: 0.38, thickness: 0.24, thighMat: iron, bootMat: brass });
  return {
    bodyGroup, torsoNode, headNode, leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg, rightLeg, motionStyle: 'colossus', headHeight: 2.1, muzzleOffset: new Vector3(0.4, 1.15, 0.85), baseHoverY: 0, baseScale: 1.15, label: '蒸汽机器人·布里茨',
  };
}

/** 5. KLED (暴怒骑士·克烈) — Wild Noxian Yordle with tricorne cavalier hat, huge white muttonchops & long steel halberd */
export function buildKledRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'kled', torsoType: 'petiteYordle', armorHex: '#8a2b24', trimHex: '#e6b84c', clothHex: '#4f2a1d',
    skinHex: '#c4b898', eyeHex: '#ffba2b', browHex: '#f0f0f0', fierceBrows: true,
  });
  const whiteFur = ctx.pbr('klFur', '#edf0f5', { metallic: 0.04, roughness: 0.78, textureKind: 'fur' });
  const hatMat = ctx.pbr('klHat', '#3b241c', { metallic: 0.12, roughness: 0.6 });
  const steel = ctx.pbr('klSt', '#ccd6e6', { metallic: 0.85, roughness: 0.22 });
  // Cavalier tricorne hat + huge bushy white mutton-chops + long Yordle ears!
  ctx.add(MeshBuilder.CreateCylinder(`klHat_${uid}`, { diameterTop: 0.36, diameterBottom: 0.74, height: 0.26, tessellation: 3 }, scene), b.headNode, hatMat).position.set(0, 0.46, 0);
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateSphere(`klCh_${s}_${uid}`, { diameterX: 0.22, diameterY: 0.16, diameterZ: 0.18 }, scene), b.headNode, whiteFur).position.set(s * 0.22, 0.12, 0.16);
    const ear = ctx.add(MeshBuilder.CreateCylinder(`klEar_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.42, tessellation: 5 }, scene), b.headNode, whiteFur);
    ear.position.set(s * 0.34, 0.26, 0);
    ear.rotation.z = -s * 1.18;
  }
  b.right.shoulder.rotation.set(-0.5, 0.1, 0.22);
  const halb = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'halberd', shaftLen: 1.48, shaftMat: b.cloth, headMat: steel, glowMat: ctx.glow('klG', '#ff7828') });
  halb.rotation.set(Math.PI * 0.44, 0, -0.14);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'feral', headHeight: 1.72, muzzleOffset: new Vector3(0, 1.0, 0.78), baseHoverY: 0, baseScale: 1.1, label: '暴怒骑士·克烈',
  };
}

/** 6. KAISA (虚空之女·卡莎) — Sleek void-symbiote bodysuit, dark flowing hair & twin floating plasma shoulder pods! */
export function buildKaisaRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'kaisa', torsoType: 'athleticFemale', armorHex: '#351c5e', trimHex: '#b452ff', clothHex: '#201038',
    skinHex: '#f0c6b2', eyeHex: '#e066ff', browHex: '#22182b',
  });
  const hair = ctx.pbr('ksHair', '#1e1628', { metallic: 0.08, roughness: 0.46 });
  const plasma = ctx.glow('ksPl', '#e664ff');
  ctx.add(MeshBuilder.CreateSphere(`ksH_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46 }, scene), b.headNode, hair).position.set(0, 0.3, -0.05);
  // Twin iconic hovering Void shoulder missile pods!
  const pods: TransformNode[] = [];
  for (const s of [-1, 1]) {
    const pod = new TransformNode(`ksPod_${s}_${uid}`, scene);
    pod.parent = b.torsoNode;
    pod.position.set(s * 0.56, 0.92, -0.18);
    ctx.add(MeshBuilder.CreateCylinder(`ksPodB_${s}_${uid}`, { diameterTop: 0.14, diameterBottom: 0.24, height: 0.46, tessellation: 6 }, scene), pod, b.armor).rotation.x = Math.PI * 0.46;
    ctx.add(MeshBuilder.CreateSphere(`ksPodG_${s}_${uid}`, { diameter: 0.18 }, scene), pod, plasma).position.set(0, 0.04, 0.24);
    pods.push(pod);
  }
  b.left.shoulder.rotation.set(-0.78, 0.2, -0.2);
  b.right.shoulder.rotation.set(-0.78, -0.2, 0.2);
  ctx.add(MeshBuilder.CreateSphere(`ksHL_${uid}`, { diameter: 0.18 }, scene), b.left.handSocket, plasma);
  ctx.add(MeshBuilder.CreateSphere(`ksHR_${uid}`, { diameter: 0.18 }, scene), b.right.handSocket, plasma);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, floatProps: pods,
    motionStyle: 'agile', headHeight: 2.12, muzzleOffset: new Vector3(0, 1.38, 0.8), baseHoverY: 0, baseScale: 1.14, label: '虚空之女·卡莎',
  };
}

/** 7. SHEN (暮光之眼·慎) — Armored Ionian ninja tank with twin back swords & floating cyan Spirit Blade! */
export function buildShenRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'shen', torsoType: 'heroicMale', armorHex: '#2c4282', trimHex: '#52d6ff', clothHex: '#1b2442',
    skinHex: '#2c4282', eyeHex: '#66f0ff', browHex: '#1b2442', maskCovered: true, pauldronScale: 1.15,
  });
  const spiritGlow = ctx.glow('shSp', '#58f2ff');
  const steel = ctx.pbr('shSt', '#ced9eb', { metallic: 0.86, roughness: 0.2 });
  // Ninja cowl + glowing cyan eyes
  ctx.add(MeshBuilder.CreateSphere(`shCowl_${uid}`, { diameterX: 0.45, diameterY: 0.45, diameterZ: 0.46 }, scene), b.headNode, b.armor).position.y = 0.22;
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateBox(`shEye_${s}_${uid}`, { width: 0.11, height: 0.04, depth: 0.05 }, scene), b.headNode, spiritGlow).position.set(s * 0.1, 0.25, 0.22);
  }
  // Floating translucent cyan Spirit Blade orbiting beside Shen!
  const orbitNode = new TransformNode(`shOrb_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.52, 0);
  const spSw = buildHeroicSword(ctx, orbitNode, { bladeLength: 1.25, bladeWidth: 0.18, bladeMat: steel, hiltMat: b.trim, coreMat: spiritGlow });
  spSw.position.set(-0.78, 0.1, -0.1);
  b.right.shoulder.rotation.set(-0.48, 0.1, 0.22);
  const kat = buildHeroicSword(ctx, b.right.handSocket, { bladeLength: 1.15, bladeWidth: 0.12, bladeMat: steel, hiltMat: b.armor, coreMat: spiritGlow });
  kat.rotation.set(Math.PI * 0.42, 0, -0.14);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, orbitNode,
    motionStyle: 'paladin', headHeight: 2.15, muzzleOffset: new Vector3(0, 1.3, 0.78), baseHoverY: 0, baseScale: 1.16, label: '暮光之眼·慎',
  };
}

/** 8. SETT (腕豪·瑟提) — Bare muscular brawler, white fur mantle, red-hair Vastaya wolf ears & golden brass knuckle gauntlets! */
export function buildSettRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'sett', torsoType: 'muscularBrawler', armorHex: '#e6ad8a', trimHex: '#f5c248', clothHex: '#5c1f36',
    skinHex: '#e6ad8a', eyeHex: '#ffaa32', browHex: '#a8283c', fierceBrows: true,
  });
  const redHair = ctx.pbr('stHair', '#b82840', { metallic: 0.08, roughness: 0.45 });
  const furMantle = ctx.pbr('stFur', '#f5f2fa', { metallic: 0.04, roughness: 0.8, textureKind: 'fur' });
  const gritGlow = ctx.glow('stGrit', '#ffb432');
  // Fluffy white fur shoulder mantle!
  const mantle = ctx.add(MeshBuilder.CreateTorus(`stMant_${uid}`, { diameter: 0.84, thickness: 0.2, tessellation: 14 }, scene), b.torsoNode, furMantle);
  mantle.position.set(0, 0.74, -0.06);
  mantle.scaling.set(1.15, 0.85, 0.9);
  // Crimson hair + iconic furry Vastaya wolf ears!
  ctx.add(MeshBuilder.CreateSphere(`stH_${uid}`, { diameterX: 0.48, diameterY: 0.36, diameterZ: 0.48 }, scene), b.headNode, redHair).position.set(0, 0.33, -0.04);
  for (const s of [-1, 1]) {
    const ear = ctx.add(MeshBuilder.CreateCylinder(`stEar_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.32, tessellation: 4 }, scene), b.headNode, redHair);
    ear.position.set(s * 0.2, 0.54, 0);
    ear.rotation.z = -s * 0.3;
    // Heavy golden brass knuckle gauntlets!
    const fist = ctx.add(MeshBuilder.CreateBox(`stFist_${s}_${uid}`, { width: 0.34, height: 0.32, depth: 0.36 }, scene), s < 0 ? b.left.handSocket : b.right.handSocket, b.trim);
    fist.position.set(0, -0.06, 0.06);
    ctx.add(MeshBuilder.CreateBox(`stK_${s}_${uid}`, { width: 0.36, height: 0.1, depth: 0.1 }, scene), s < 0 ? b.left.handSocket : b.right.handSocket, gritGlow).position.set(0, -0.06, 0.22);
  }
  b.left.shoulder.rotation.set(-0.62, 0.25, -0.2);
  b.right.shoulder.rotation.set(-0.68, -0.25, 0.2);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'paladin', headHeight: 2.18, muzzleOffset: new Vector3(0, 1.3, 0.78), baseHoverY: 0, baseScale: 1.18, label: '腕豪·瑟提',
  };
}

/** 9. SYNDRA (暗黑元首·辛德拉) — Levitating dark sorceress with horned crown, white hair & 3 orbiting Dark Spheres! */
export function buildSyndraRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'syndra', torsoType: 'athleticFemale', armorHex: '#4a1b78', trimHex: '#d482ff', clothHex: '#240c40',
    skinHex: '#f0d8eb', eyeHex: '#e666ff', browHex: '#e0e6f5', cape: true,
  });
  const whiteHair = ctx.pbr('syHair', '#eef2fa', { metallic: 0.12, roughness: 0.4 });
  const darkOrb = ctx.glow('syOrb', '#b836ff');
  const orbCore = ctx.glow('syCore', '#220636');
  ctx.add(MeshBuilder.CreateSphere(`syH_${uid}`, { diameterX: 0.45, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, whiteHair).position.set(0, 0.3, -0.05);
  // Horned dark sovereign crown!
  for (const s of [-1, 1]) {
    buildTaperedCurve(ctx, b.headNode, `syHorn_${s}`, [new Vector3(s * 0.16, 0.36, 0.08), new Vector3(s * 0.32, 0.56, 0.04), new Vector3(s * 0.24, 0.74, -0.02)], 0.055, 0.015, b.armor, 8);
  }
  // 3 Iconic Orbiting Dark Spheres!
  const orbitNode = new TransformNode(`syOrbs_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.65, 0);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const x = Math.cos(ang) * 0.86;
    const z = Math.sin(ang) * 0.86;
    ctx.add(MeshBuilder.CreateSphere(`syO_${i}_${uid}`, { diameter: 0.32 }, scene), orbitNode, orbCore).position.set(x, 0.15, z);
    ctx.add(MeshBuilder.CreateTorus(`syOR_${i}_${uid}`, { diameter: 0.36, thickness: 0.045, tessellation: 12 }, scene), orbitNode, darkOrb).position.set(x, 0.15, z);
  }
  b.left.shoulder.rotation.set(-0.55, 0.2, -0.35);
  b.right.shoulder.rotation.set(-0.55, -0.2, 0.35);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, orbitNode,
    motionStyle: 'levitating', headHeight: 2.34, muzzleOffset: new Vector3(0, 1.5, 0.75), baseHoverY: 0.26, baseScale: 1.14, label: '暗黑元首·辛德拉',
  };
}

/** 10. VI (皮城执法官·蔚) — Piltover enforcer with bright pink punk hair, goggles & MASSIVE twin Hextech Power Gauntlets! */
export function buildViRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'vi', torsoType: 'athleticFemale', armorHex: '#333b5c', trimHex: '#e6b24c', clothHex: '#9e264a',
    skinHex: '#f5ccb8', eyeHex: '#56e8ff', browHex: '#ff4896', fierceBrows: true, pauldronScale: 0.9,
  });
  const pinkHair = ctx.pbr('viHair', '#ff4298', { metallic: 0.08, roughness: 0.42, emissiveHex: '#ff2b84', emissiveScale: 0.15 });
  const hexGlow = ctx.glow('viHex', '#4ef0ff');
  ctx.add(MeshBuilder.CreateSphere(`viH_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46 }, scene), b.headNode, pinkHair).position.set(0, 0.32, -0.04);
  ctx.add(MeshBuilder.CreateBox(`viSpk_${uid}`, { width: 0.18, height: 0.26, depth: 0.34 }, scene), b.headNode, pinkHair).position.set(0, 0.5, 0.04);
  // COLOSSAL TWIN HEXTECH ATLAS GAUNTLETS!
  for (const [s, hand] of [[-1, b.left.handSocket], [1, b.right.handSocket]] as const) {
    ctx.add(MeshBuilder.CreateBox(`viG_${s}_${uid}`, { width: 0.44, height: 0.48, depth: 0.46 }, scene), hand, b.trim).position.set(0, -0.08, 0.08);
    ctx.add(MeshBuilder.CreateSphere(`viGC_${s}_${uid}`, { diameter: 0.22 }, scene), hand, hexGlow).position.set(s * 0.18, -0.06, 0.12);
  }
  b.left.shoulder.rotation.set(-0.62, 0.22, -0.22);
  b.right.shoulder.rotation.set(-0.68, -0.22, 0.22);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'paladin', headHeight: 2.12, muzzleOffset: new Vector3(0, 1.25, 0.78), baseHoverY: 0, baseScale: 1.15, label: '皮城执法官·蔚',
  };
}

/** 11. TEEMO (迅捷斥候·提莫) — Adorable green-capped Bandle Scout Yordle with goggles, feather, bamboo blowgun & poison mushroom backpack! */
export function buildTeemoRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'teemo', torsoType: 'petiteYordle', armorHex: '#3f7d3a', trimHex: '#d99a38', clothHex: '#6e4c2e',
    skinHex: '#e6c298', eyeHex: '#322014', browHex: '#6e4c2e', smile: true,
  });
  const capMat = ctx.pbr('teCap', '#3a8c40', { metallic: 0.08, roughness: 0.56 });
  const redFeather = ctx.pbr('teFea', '#e63838', { metallic: 0.08, roughness: 0.5 });
  const shroomGlow = ctx.glow('teShr', '#a252ff');
  const lensGlow = ctx.glow('teLen', '#6eff6e');
  // Iconic Bandle Scout Cap + Red Feather + Goggles + Huge Poison Shroom on back!
  ctx.add(MeshBuilder.CreateSphere(`teCapM_${uid}`, { diameterX: 0.62, diameterY: 0.36, diameterZ: 0.6 }, scene), b.headNode, capMat).position.set(0, 0.42, -0.02);
  ctx.add(MeshBuilder.CreateCylinder(`teFeaM_${uid}`, { diameterTop: 0.02, diameterBottom: 0.1, height: 0.34, tessellation: 4 }, scene), b.headNode, redFeather).position.set(0.24, 0.58, -0.06);
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateTorus(`teG_${s}_${uid}`, { diameter: 0.16, thickness: 0.036, tessellation: 10 }, scene), b.headNode, b.trim).position.set(s * 0.12, 0.4, 0.24);
    ctx.add(MeshBuilder.CreateSphere(`teGL_${s}_${uid}`, { diameter: 0.11 }, scene), b.headNode, lensGlow).position.set(s * 0.12, 0.4, 0.26);
  }
  // Glowing purple toxic mushroom backpack!
  ctx.add(MeshBuilder.CreateSphere(`teShCap_${uid}`, { diameterX: 0.52, diameterY: 0.28, diameterZ: 0.52 }, scene), b.torsoNode, shroomGlow).position.set(0, 0.48, -0.34);
  // Bamboo blowgun held forward!
  b.right.shoulder.rotation.set(-0.85, 0, 0.12);
  ctx.add(MeshBuilder.CreateCylinder(`teGun_${uid}`, { diameter: 0.09, height: 1.05, tessellation: 8 }, scene), b.right.handSocket, b.trim).rotation.x = Math.PI * 0.5 + 0.8;
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'agile', headHeight: 1.7, muzzleOffset: new Vector3(0, 0.95, 0.85), baseHoverY: 0, baseScale: 1.06, label: '迅捷斥候·提莫',
  };
}

/** 12. SWAIN (诺克萨斯统领·斯维因) — Aristocratic white-haired grand general in crimson-black coat, glowing crimson demon hand & dark raven wing! */
export function buildSwainRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'swain', torsoType: 'heroicMale', armorHex: '#291820', trimHex: '#d4a248', clothHex: '#7d1624',
    skinHex: '#e6cbb8', eyeHex: '#ff3044', browHex: '#d8dde8', fierceBrows: true, cape: true, pauldronScale: 1.15,
  });
  const whiteHair = ctx.pbr('swHair', '#e8eef5', { metallic: 0.1, roughness: 0.42 });
  const demonGlow = ctx.glow('swDem', '#ff223a');
  ctx.add(MeshBuilder.CreateSphere(`swH_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.48 }, scene), b.headNode, whiteHair).position.set(0, 0.32, -0.05);
  // Iconic glowing crimson Demon Hand on left arm!
  ctx.add(MeshBuilder.CreateSphere(`swDH_${uid}`, { diameter: 0.32 }, scene), b.left.handSocket, demonGlow).position.set(0, -0.06, 0.06);
  // Shadow-crimson Demon Raven Wings unfolding behind coat!
  const wingLeft = new TransformNode(`swWL_${uid}`, scene);
  wingLeft.parent = b.torsoNode;
  wingLeft.position.set(-0.22, 0.62, -0.24);
  const wingRight = new TransformNode(`swWR_${uid}`, scene);
  wingRight.parent = b.torsoNode;
  wingRight.position.set(0.22, 0.62, -0.24);
  for (const [s, wr] of [[-1, wingLeft], [1, wingRight]] as const) {
    for (let f = 0; f < 3; f++) {
      const feather = ctx.add(MeshBuilder.CreateBox(`swF_${s}_${f}_${uid}`, { width: 0.85 - f * 0.14, height: 0.18, depth: 0.04 }, scene), wr, f === 0 ? demonGlow : b.cloth);
      feather.position.set(s * (0.42 + f * 0.08), 0.14 - f * 0.22, -0.04);
      feather.rotation.z = s * (0.32 - f * 0.22);
    }
  }
  b.left.shoulder.rotation.set(-0.72, 0.18, -0.24);
  b.right.shoulder.rotation.set(-0.35, -0.1, 0.2);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, wingLeft, wingRight,
    motionStyle: 'caster', headHeight: 2.18, muzzleOffset: new Vector3(0, 1.35, 0.82), baseHoverY: 0, baseScale: 1.16, label: '诺克萨斯统领·斯维因',
  };
}

/** 13. PYKE (血港鬼影·派克) — Spectral Bilgewater harpoon assassin with sea-green bandana mask, glowing cyan eyes, shoulder fin & serrated Bone Harpoon! */
export function buildPykeRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = buildHumanoidBase(ctx, {
    prefix: 'pyke', torsoType: 'heroicMale', armorHex: '#1b4745', trimHex: '#42ffc8', clothHex: '#12292b',
    skinHex: '#63807c', eyeHex: '#48ffcf', browHex: '#1b4745', maskCovered: true, cape: true,
  });
  const ghostGlow = ctx.glow('pyG', '#3effd0');
  const boneMat = ctx.pbr('pyBone', '#e6dfc8', { metallic: 0.15, roughness: 0.46 });
  // Spectral skull bandana + glowing sea-green eyes + jagged dorsal shoulder spikes!
  ctx.add(MeshBuilder.CreateCylinder(`pyBand_${uid}`, { diameterTop: 0.44, diameterBottom: 0.36, height: 0.24, tessellation: 10 }, scene), b.headNode, b.cloth).position.set(0, 0.14, 0.04);
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateBox(`pyEye_${s}_${uid}`, { width: 0.11, height: 0.045, depth: 0.05 }, scene), b.headNode, ghostGlow).position.set(s * 0.1, 0.28, 0.22);
    const fin = ctx.add(MeshBuilder.CreateCylinder(`pyFin_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.18, height: 0.44, tessellation: 4 }, scene), s < 0 ? b.left.shoulder : b.right.shoulder, boneMat);
    fin.position.set(s * 0.14, 0.24, -0.06);
    fin.rotation.z = -s * 0.4;
  }
  b.right.shoulder.rotation.set(-0.62, 0.12, 0.24);
  const harp = buildHeroicSword(ctx, b.right.handSocket, { bladeLength: 1.15, bladeWidth: 0.18, bladeMat: boneMat, hiltMat: b.armor, coreMat: ghostGlow });
  harp.rotation.set(Math.PI * 0.46, 0, -0.15);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'agile', headHeight: 2.15, muzzleOffset: new Vector3(0, 1.3, 0.85), baseHoverY: 0, baseScale: 1.15, label: '血港鬼影·派克',
  };
}
