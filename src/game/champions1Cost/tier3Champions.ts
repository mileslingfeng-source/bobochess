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

function mkHero(
  ctx: SculptContext,
  p: string,
  torsoType: 'heroicMale' | 'muscularBrawler' | 'athleticFemale',
  armorHex: string,
  trimHex: string,
  clothHex: string,
  skinHex: string,
  eyeHex: string,
  browHex: string,
  opts?: { pauldronScale?: number; cape?: boolean; fierce?: boolean; smile?: boolean },
) {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`${p}Body_${uid}`, scene);
  const armor = ctx.pbr(`${p}Arm`, armorHex, { metallic: 0.62, roughness: 0.3, textureKind: 'armor' });
  const trim = ctx.pbr(`${p}Trim`, trimHex, { metallic: 0.86, roughness: 0.22 });
  const cloth = ctx.pbr(`${p}Cloth`, clothHex, { metallic: 0.1, roughness: 0.6, textureKind: 'cloth' });
  const skin = ctx.pbr(`${p}Skin`, skinHex, { metallic: 0.03, roughness: 0.56 });
  const isF = torsoType === 'athleticFemale';
  const hipY = isF ? 0.82 : 0.78;
  const torsoNode = new TransformNode(`${p}Torso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, hipY, 0);
  buildSculptedTorso(ctx, torsoNode, torsoType, armor, cloth, trim);

  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex, eyeHex, browHex, fierceBrows: opts?.fierce, smile: opts?.smile, scale: isF ? 0.96 : 1.0,
  });
  headNode.position.set(0, isF ? 0.82 : 0.88, 0.02);

  const shX = isF ? 0.35 : torsoType === 'muscularBrawler' ? 0.49 : 0.45;
  const shY = isF ? 0.64 : 0.68;
  const armLen = isF ? 0.33 : 0.38;
  const armT = isF ? 0.135 : torsoType === 'muscularBrawler' ? 0.22 : 0.19;
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-shX, shY, 0), upperLen: armLen, foreLen: armLen * 0.94, thickness: armT,
    upperMat: armor, foreMat: trim, handMat: skin, pauldronMat: opts?.pauldronScale ? armor : undefined,
    pauldronTrimMat: opts?.pauldronScale ? trim : undefined, pauldronScale: opts?.pauldronScale,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(shX, shY, 0), upperLen: armLen, foreLen: armLen * 0.94, thickness: armT,
    upperMat: armor, foreMat: trim, handMat: skin, pauldronMat: opts?.pauldronScale ? armor : undefined,
    pauldronTrimMat: opts?.pauldronScale ? trim : undefined, pauldronScale: opts?.pauldronScale,
  });
  const legX = isF ? 0.14 : 0.19;
  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, { hipPos: new Vector3(-legX, hipY, 0), thighLen: 0.39, shinLen: 0.4, thickness: isF ? 0.15 : 0.21, thighMat: cloth, bootMat: armor, trimMat: trim });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, { hipPos: new Vector3(legX, hipY, 0), thighLen: 0.39, shinLen: 0.4, thickness: isF ? 0.15 : 0.21, thighMat: cloth, bootMat: armor, trimMat: trim });
  const capeNode = opts?.cape ? buildFlowingCape(ctx, torsoNode, { attachPos: new Vector3(0, shY + 0.08, -0.2), topWidth: shX * 1.15, bottomWidth: shX * 1.65, length: 1.0, mainMat: cloth, trimMat: trim }) : undefined;
  return { bodyGroup, torsoNode, headNode, left, right, leftLeg, rightLeg, capeNode, armor, trim, cloth, skin };
}

/** 1. WARRIOR / OLAF (狂战斧士·奥拉夫) — Horned Viking helmet, orange beard & dual flaming Berserker Axes! */
export function buildOlafRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'olaf', 'muscularBrawler', '#8c3424', '#e6b85c', '#45281c', '#ebb694', '#ffaa38', '#c85a1c', { fierce: true, pauldronScale: 1.1 });
  const beard = ctx.pbr('olB', '#d66824', { metallic: 0.06, roughness: 0.6 });
  const hornMat = ctx.pbr('olHn', '#ede4ce', { metallic: 0.12, roughness: 0.42 });
  const steel = ctx.pbr('olSt', '#cfd8e8', { metallic: 0.88, roughness: 0.2 });
  const fireG = ctx.glow('olG', '#ff6e24');
  // Viking horned iron helm + braided fiery orange beard!
  ctx.add(MeshBuilder.CreateSphere(`olHelm_${uid}`, { diameterX: 0.48, diameterY: 0.34, diameterZ: 0.48 }, scene), b.headNode, steel).position.set(0, 0.34, 0);
  ctx.add(MeshBuilder.CreateCylinder(`olBeard_${uid}`, { diameterTop: 0.32, diameterBottom: 0.12, height: 0.36, tessellation: 6 }, scene), b.headNode, beard).position.set(0, -0.04, 0.16);
  for (const s of [-1, 1]) {
    buildTaperedCurve(ctx, b.headNode, `olHorn_${s}`, [new Vector3(s * 0.22, 0.38, 0), new Vector3(s * 0.44, 0.5, 0.06), new Vector3(s * 0.36, 0.72, 0.1)], 0.075, 0.015, hornMat, 8);
    const axe = buildHeroicPolearm(ctx, s < 0 ? b.left.handSocket : b.right.handSocket, { kind: 'axe', shaftLen: 0.96, shaftMat: b.cloth, headMat: steel, glowMat: fireG });
    axe.rotation.set(Math.PI * 0.44, 0, s * -0.18);
  }
  b.left.shoulder.rotation.set(-0.48, 0.16, -0.24);
  b.right.shoulder.rotation.set(-0.56, -0.16, 0.24);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'paladin', headHeight: 2.18, muzzleOffset: new Vector3(0, 1.3, 0.8), baseHoverY: 0, baseScale: 1.17, label: '狂战斧士·奥拉夫',
  };
}

/** 2. VARUS (惩戒之箭·韦鲁斯) — Violet Darkin corruption, flowing crimson scarf, white hair & glowing Darkin Blight Bow */
export function buildVarusRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'varus', 'heroicMale', '#4e1f78', '#ff48b0', '#7a1942', '#d6c4e6', '#ff48b8', '#e6e8f5', { fierce: true, cape: true });
  const whiteH = ctx.pbr('vaH', '#edf2fa', { metallic: 0.1, roughness: 0.42 });
  const darkinG = ctx.glow('vaG', '#ff3cc8');
  ctx.add(MeshBuilder.CreateSphere(`vaHd_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, whiteH).position.set(0, 0.32, -0.04);
  b.left.shoulder.rotation.set(-0.92, 0.25, -0.1);
  b.right.shoulder.rotation.set(-0.75, -0.25, 0.18);
  const bow = buildHeroicBow(ctx, b.left.handSocket, { bowMat: b.armor, glowMat: darkinG, scale: 1.15 });
  bow.rotation.set(0.92, 0, 0);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'agile', headHeight: 2.16, muzzleOffset: new Vector3(0, 1.35, 0.88), baseHoverY: 0, baseScale: 1.15, label: '惩戒之箭·韦鲁斯',
  };
}

/** 3. SONA (琴瑟仙女·娑娜) — Levitating celestial musician with twin long cyan pigtails & floating golden Etwahl harp in front! */
export function buildSonaRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'sona', 'athleticFemale', '#266cd4', '#ffd85c', '#184294', '#f7d5c0', '#66ecff', '#48d6ff', { smile: true, cape: true });
  const cyanH = ctx.pbr('soH', '#4ad8ff', { metallic: 0.12, roughness: 0.38 });
  const harpG = ctx.glow('soG', '#ffe875');
  ctx.add(MeshBuilder.CreateSphere(`soHd_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46 }, scene), b.headNode, cyanH).position.set(0, 0.3, -0.04);
  // Iconic twin long cascading cyan pigtails!
  for (const s of [-1, 1]) {
    buildTaperedCurve(ctx, b.headNode, `sonaTail_${s}`, [new Vector3(s * 0.24, 0.28, -0.04), new Vector3(s * 0.46, 0.02, -0.14), new Vector3(s * 0.38, -0.52, -0.16)], 0.09, 0.03, cyanH, 10);
  }
  // Floating ornate golden Etwahl Harp right in front of Sona!
  const harp = new TransformNode(`soHarp_${uid}`, scene);
  harp.parent = b.torsoNode;
  harp.position.set(0, 0.38, 0.56);
  ctx.add(MeshBuilder.CreateBox(`soHB_${uid}`, { width: 1.18, height: 0.12, depth: 0.38 }, scene), harp, b.trim);
  ctx.add(MeshBuilder.CreateBox(`soHS_${uid}`, { width: 0.92, height: 0.04, depth: 0.24 }, scene), harp, harpG).position.y = 0.07;
  b.left.shoulder.rotation.set(-0.78, 0.22, -0.18);
  b.right.shoulder.rotation.set(-0.78, -0.22, 0.18);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, floatProps: [harp],
    motionStyle: 'levitating', headHeight: 2.3, muzzleOffset: new Vector3(0, 1.45, 0.85), baseHoverY: 0.24, baseScale: 1.14, label: '琴瑟仙女·娑娜',
  };
}

/** 4. KATARINA (不祥之刃·卡特琳娜) — Crimson flowing hair, black leather assassin gear & twin glowing crimson Noxian daggers! */
export function buildKatarinaRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'kat', 'athleticFemale', '#242029', '#d4a248', '#8c1c30', '#f5ccb8', '#6effa0', '#b81c36', { fierce: true });
  const crimH = ctx.pbr('kaHair', '#c9223c', { metallic: 0.08, roughness: 0.42 });
  const steel = ctx.pbr('kaSt', '#dce4f0', { metallic: 0.9, roughness: 0.18 });
  const glow = ctx.glow('kaG', '#ff3052');
  ctx.add(MeshBuilder.CreateSphere(`kaHd_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46 }, scene), b.headNode, crimH).position.set(0, 0.3, -0.05);
  const hairTail = buildFlowingCape(ctx, b.headNode, { attachPos: new Vector3(0, 0.22, -0.18), topWidth: 0.38, bottomWidth: 0.56, length: 0.78, mainMat: crimH });
  for (const [s, hand] of [[-1, b.left.handSocket], [1, b.right.handSocket]] as const) {
    const dag = buildHeroicSword(ctx, hand, { bladeLength: 0.88, bladeWidth: 0.14, bladeMat: steel, hiltMat: b.trim, coreMat: glow });
    dag.rotation.set(Math.PI * 0.48, 0, s * -0.25);
  }
  b.left.shoulder.rotation.set(-0.55, 0.22, -0.3);
  b.right.shoulder.rotation.set(-0.55, -0.22, 0.3);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: hairTail,
    motionStyle: 'agile', headHeight: 2.12, muzzleOffset: new Vector3(0, 1.3, 0.76), baseHoverY: 0, baseScale: 1.14, label: '不祥之刃·卡特琳娜',
  };
}

/** 5. VAYNE (暗夜猎手·薇恩) — Red hunter shades, flowing crimson cape, dark leather & twin Silver-Bolt Crossbows! */
export function buildVayneRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'vayne', 'athleticFemale', '#2b1e3d', '#c4ccd8', '#8c182e', '#f2ccb8', '#ff3248', '#1c1824', { fierce: true, cape: true });
  const darkH = ctx.pbr('vyH', '#1d1626', { metallic: 0.08, roughness: 0.45 });
  const redLens = ctx.glow('vyLens', '#ff2848');
  const boltG = ctx.glow('vyG', '#e6ecff');
  ctx.add(MeshBuilder.CreateSphere(`vyHd_${uid}`, { diameterX: 0.45, diameterY: 0.38, diameterZ: 0.46 }, scene), b.headNode, darkH).position.set(0, 0.3, -0.05);
  // Signature crimson night-hunter sunglasses!
  ctx.add(MeshBuilder.CreateBox(`vySh_${uid}`, { width: 0.32, height: 0.09, depth: 0.08 }, scene), b.headNode, redLens).position.set(0, 0.21, 0.21);
  // Heavy silver crossbow on back + wrist crossbow in right hand!
  const xbow = buildHeroicBow(ctx, b.right.handSocket, { bowMat: b.trim, glowMat: boltG, scale: 0.78 });
  xbow.rotation.set(Math.PI * 0.5 + 0.6, Math.PI * 0.5, 0);
  b.right.shoulder.rotation.set(-0.85, -0.1, 0.14);
  b.left.shoulder.rotation.set(-0.45, 0.2, -0.2);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'agile', headHeight: 2.12, muzzleOffset: new Vector3(0, 1.32, 0.85), baseHoverY: 0, baseScale: 1.14, label: '暗夜猎手·薇恩',
  };
}

/** 6. YASUO (疾风剑豪·亚索) — Iconic towering samurai ponytail, single armored left pauldron, swirling wind & long curved Katana! */
export function buildYasuoRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'yasuo', 'heroicMale', '#294c82', '#d6deeb', '#1e2c4a', '#ecc2a4', '#66d8ff', '#221c20', { fierce: true });
  const darkH = ctx.pbr('yaH', '#221c24', { metallic: 0.08, roughness: 0.48 });
  const windG = ctx.glow('yaW', '#7ef0ff', 0.85);
  // Iconic huge samurai spiky high ponytail!
  ctx.add(MeshBuilder.CreateSphere(`yaHd_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, darkH).position.set(0, 0.32, -0.04);
  buildTaperedCurve(ctx, b.headNode, 'yasuoTail', [new Vector3(0, 0.44, -0.14), new Vector3(0, 0.68, -0.34), new Vector3(0, 0.24, -0.58)], 0.14, 0.04, darkH, 10);
  // Single iconic chunky shoulder pauldron on left arm
  ctx.add(MeshBuilder.CreateSphere(`yaPauld_${uid}`, { diameterX: 0.42, diameterY: 0.3, diameterZ: 0.42 }, scene), b.left.shoulder, b.trim).position.set(-0.08, 0.08, 0);
  // Orbiting gale wind swirl!
  const orbitNode = new TransformNode(`yaWind_${uid}`, scene);
  orbitNode.parent = b.torsoNode;
  orbitNode.position.set(0, 0.2, 0);
  ctx.add(MeshBuilder.CreateTorus(`yaWR_${uid}`, { diameter: 1.32, thickness: 0.06, tessellation: 20 }, scene), orbitNode, windG).rotation.x = 0.25;
  // Long slender gleaming samurai Katana!
  b.right.shoulder.rotation.set(-0.48, 0.14, 0.26);
  const kat = buildHeroicSword(ctx, b.right.handSocket, { bladeLength: 1.48, bladeWidth: 0.1, bladeMat: b.trim, hiltMat: b.cloth, coreMat: windG });
  kat.rotation.set(Math.PI * 0.42, 0, -0.18);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, orbitNode,
    motionStyle: 'agile', headHeight: 2.18, muzzleOffset: new Vector3(0, 1.32, 0.85), baseHoverY: 0, baseScale: 1.16, label: '疾风剑豪·亚索',
  };
}

/** 7. MORGANA (堕落天使·莫甘娜) — Dark-violet fallen seraph with 6 sweeping twilight raven wings, fallen crown & arcane chains! */
export function buildMorganaRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'morg', 'athleticFemale', '#3c1660', '#c870ff', '#1c0c30', '#dec8ec', '#e664ff', '#28123d', { fierce: true, cape: true });
  const darkH = ctx.pbr('moH', '#221038', { metallic: 0.1, roughness: 0.46 });
  const soulG = ctx.glow('moG', '#c84cff');
  ctx.add(MeshBuilder.CreateSphere(`moHd_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46 }, scene), b.headNode, darkH).position.set(0, 0.3, -0.05);
  // Sweeping dark-violet fallen angel wings!
  const wingLeft = new TransformNode(`moWL_${uid}`, scene);
  wingLeft.parent = b.torsoNode;
  wingLeft.position.set(-0.2, 0.6, -0.22);
  const wingRight = new TransformNode(`moWR_${uid}`, scene);
  wingRight.parent = b.torsoNode;
  wingRight.position.set(0.2, 0.6, -0.22);
  for (const [s, wr] of [[-1, wingLeft], [1, wingRight]] as const) {
    for (let f = 0; f < 4; f++) {
      const ft = ctx.add(MeshBuilder.CreateBox(`moF_${s}_${f}_${uid}`, { width: 1.05 - f * 0.12, height: 0.16, depth: 0.036 }, scene), wr, f % 2 === 0 ? b.armor : soulG);
      ft.position.set(s * (0.46 + f * 0.06), 0.24 - f * 0.22, -0.04);
      ft.rotation.z = s * (0.34 - f * 0.24);
    }
  }
  b.left.shoulder.rotation.set(-0.62, 0.2, -0.28);
  b.right.shoulder.rotation.set(-0.62, -0.2, 0.28);
  ctx.add(MeshBuilder.CreateSphere(`moHL_${uid}`, { diameter: 0.2 }, scene), b.left.handSocket, soulG);
  ctx.add(MeshBuilder.CreateSphere(`moHR_${uid}`, { diameter: 0.2 }, scene), b.right.handSocket, soulG);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode, wingLeft, wingRight,
    motionStyle: 'levitating', headHeight: 2.34, muzzleOffset: new Vector3(0, 1.48, 0.8), baseHoverY: 0.24, baseScale: 1.14, label: '堕落天使·莫甘娜',
  };
}

/** 8. NUNU & WILLUMP (雪原双子·努努) — Big fluffy white 4-horned Yeti beast with tiny blue-hooded Nunu riding on his shoulders + Giant Snowball! */
export function buildNunuRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`nunuBody_${uid}`, scene);
  const yetiFur = ctx.pbr('nuFur', '#e8f4ff', { metallic: 0.04, roughness: 0.82, textureKind: 'fur' });
  const yetiBlue = ctx.pbr('nuBlue', '#4a98e8', { metallic: 0.1, roughness: 0.55 });
  const hornMat = ctx.pbr('nuHorn', '#7898c8', { metallic: 0.2, roughness: 0.45 });
  const eyeGlow = ctx.glow('nuEye', '#58f2ff');
  const torsoNode = new TransformNode(`nuTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.68, 0);
  // Big round furry Yeti body!
  ctx.add(MeshBuilder.CreateSphere(`nuHull_${uid}`, { diameterX: 1.04, diameterY: 0.96, diameterZ: 0.96, segments: 12 }, scene), torsoNode, yetiFur).position.set(0, 0.48, 0);
  // Cute Yeti head + twin curved ice-blue horns!
  const headNode = new TransformNode(`nuHead_${uid}`, scene);
  headNode.parent = torsoNode;
  headNode.position.set(0, 0.78, 0.36);
  ctx.add(MeshBuilder.CreateSphere(`nuYH_${uid}`, { diameterX: 0.52, diameterY: 0.46, diameterZ: 0.46 }, scene), headNode, yetiFur).position.y = 0.14;
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateSphere(`nuYE_${s}_${uid}`, { diameter: 0.1 }, scene), headNode, eyeGlow).position.set(s * 0.13, 0.18, 0.22);
    buildTaperedCurve(ctx, headNode, `nuHorn_${s}`, [new Vector3(s * 0.18, 0.32, 0), new Vector3(s * 0.38, 0.46, 0.08), new Vector3(s * 0.32, 0.62, 0.14)], 0.075, 0.02, hornMat, 8);
  }
  // Tiny blue-hooded Nunu rider perched proudly on Willump's shoulders!
  ctx.add(MeshBuilder.CreateSphere(`nuBoyB_${uid}`, { diameter: 0.34 }, scene), torsoNode, yetiBlue).position.set(0, 1.06, -0.06);
  ctx.add(MeshBuilder.CreateSphere(`nuBoyH_${uid}`, { diameter: 0.28 }, scene), torsoNode, ctx.pbr('nuSkin', '#f5ccb0', {})).position.set(0, 1.32, -0.04);
  ctx.add(MeshBuilder.CreateCylinder(`nuBoyHat_${uid}`, { diameterTop: 0.04, diameterBottom: 0.3, height: 0.24, tessellation: 6 }, scene), torsoNode, yetiBlue).position.set(0, 1.5, -0.06);
  const left = buildArticulatedArm(ctx, torsoNode, -1, { shoulderPos: new Vector3(-0.56, 0.56, 0.06), upperLen: 0.36, foreLen: 0.38, thickness: 0.25, upperMat: yetiFur, foreMat: yetiFur, handMat: yetiBlue });
  const right = buildArticulatedArm(ctx, torsoNode, 1, { shoulderPos: new Vector3(0.56, 0.56, 0.06), upperLen: 0.36, foreLen: 0.38, thickness: 0.25, upperMat: yetiFur, foreMat: yetiFur, handMat: yetiBlue });
  // Giant Glowing Snowball held in right paw!
  ctx.add(MeshBuilder.CreateSphere(`nuSnow_${uid}`, { diameter: 0.48 }, scene), right.handSocket, yetiFur).position.set(0, -0.04, 0.18);
  left.shoulder.rotation.set(-0.32, 0, -0.18);
  right.shoulder.rotation.set(-0.52, 0, 0.18);
  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, { hipPos: new Vector3(-0.26, 0.68, 0), thighLen: 0.32, shinLen: 0.36, thickness: 0.26, thighMat: yetiFur, bootMat: yetiBlue });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, { hipPos: new Vector3(0.26, 0.68, 0), thighLen: 0.32, shinLen: 0.36, thickness: 0.26, thighMat: yetiFur, bootMat: yetiBlue });
  return {
    bodyGroup, torsoNode, headNode, leftArm: left.shoulder, rightArm: right.shoulder, leftForearm: left.forearm, rightForearm: right.forearm,
    leftLeg, rightLeg, motionStyle: 'colossus', headHeight: 2.18, muzzleOffset: new Vector3(0, 1.15, 0.85), baseHoverY: 0, baseScale: 1.16, label: '雪原双子·努努',
  };
}

/** 9. JAYCE (未来守护者·杰斯) — Crimson-gold Piltover Defender jacket, slicked dark hair & glowing blue Mercury Hammer! */
export function buildJayceRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'jayce', 'heroicMale', '#b53232', '#f2c852', '#252c44', '#f2c4a6', '#52dcff', '#2b1e1a', { fierce: true, pauldronScale: 1.05 });
  const hair = ctx.pbr('jaH', '#2c1e1a', { metallic: 0.08, roughness: 0.48 });
  const hexG = ctx.glow('jaG', '#4cf0ff');
  ctx.add(MeshBuilder.CreateSphere(`jaHd_${uid}`, { diameterX: 0.46, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, hair).position.set(0, 0.32, -0.04);
  b.right.shoulder.rotation.set(-0.5, 0.1, 0.22);
  const ham = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'hammer', shaftLen: 1.56, shaftMat: b.cloth, headMat: b.trim, glowMat: hexG });
  ham.rotation.set(Math.PI * 0.44, 0, -0.15);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'paladin', headHeight: 2.16, muzzleOffset: new Vector3(0, 1.32, 0.86), baseHoverY: 0, baseScale: 1.15, label: '未来守护者·杰斯',
  };
}

/** 10. EKKO (时间刺客·艾克) — White punk mohawk, crimson scarf, glowing cyan Z-Drive hourglass backpack & neon Chrono-Bat! */
export function buildEkkoRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'ekko', 'heroicMale', '#297a72', '#64fff0', '#8c2838', '#8a5b40', '#5effef', '#eef4fa', { fierce: true });
  const whiteH = ctx.pbr('ekH', '#f2f7ff', { metallic: 0.08, roughness: 0.44 });
  const chronoG = ctx.glow('ekG', '#4dfff4');
  // Iconic tall white mohawk!
  ctx.add(MeshBuilder.CreateBox(`ekMo_${uid}`, { width: 0.14, height: 0.32, depth: 0.46 }, scene), b.headNode, whiteH).position.set(0, 0.46, -0.02);
  // Glowing cyan Z-Drive Hourglass Backpack!
  ctx.add(MeshBuilder.CreateCylinder(`ekZD_${uid}`, { diameter: 0.34, height: 0.56, tessellation: 10 }, scene), b.torsoNode, chronoG).position.set(0, 0.54, -0.34);
  b.right.shoulder.rotation.set(-0.55, 0.1, 0.25);
  const bat = buildHeroicSword(ctx, b.right.handSocket, { bladeLength: 1.18, bladeWidth: 0.16, bladeMat: b.trim, hiltMat: b.armor, coreMat: chronoG });
  bat.rotation.set(Math.PI * 0.44, 0, -0.16);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'agile', headHeight: 2.15, muzzleOffset: new Vector3(0, 1.3, 0.8), baseHoverY: 0, baseScale: 1.15, label: '时间刺客·艾克',
  };
}

/** 11. JARVAN IV (德玛西亚皇子·嘉文四世) — Gleaming full golden-dragon prince armor, tall royal banner on back & Dragon-Head Lance! */
export function buildJarvanRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'j4', 'heroicMale', '#e6b83c', '#ffe275', '#244ea8', '#f0bfa0', '#66d8ff', '#2a1c14', { fierce: true, cape: true, pauldronScale: 1.35 });
  const lanceG = ctx.glow('j4G', '#ffe668');
  // Dragon-crest golden prince crown!
  ctx.add(MeshBuilder.CreateCylinder(`j4Cr_${uid}`, { diameterTop: 0.44, diameterBottom: 0.38, height: 0.24, tessellation: 8 }, scene), b.headNode, b.trim).position.set(0, 0.42, 0);
  // Royal Demacian Flag Standard rising behind his back!
  ctx.add(MeshBuilder.CreateCylinder(`j4Pole_${uid}`, { diameter: 0.055, height: 1.3, tessellation: 6 }, scene), b.torsoNode, b.trim).position.set(-0.22, 0.96, -0.28);
  ctx.add(MeshBuilder.CreateBox(`j4Flag_${uid}`, { width: 0.42, height: 0.62, depth: 0.04 }, scene), b.torsoNode, b.cloth).position.set(-0.22, 1.24, -0.32);
  b.right.shoulder.rotation.set(-0.48, 0.1, 0.24);
  const lance = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'spear', shaftLen: 1.75, shaftMat: b.armor, headMat: b.trim, glowMat: lanceG });
  lance.rotation.set(Math.PI * 0.42, 0, -0.14);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'paladin', headHeight: 2.22, muzzleOffset: new Vector3(0, 1.35, 0.88), baseHoverY: 0, baseScale: 1.17, label: '德玛西亚皇子·嘉文四世',
  };
}

/** 12. RYZE (符文法师·瑞兹) — Iconic blue-skinned arcane mage, bald with long beard, giant rolled Rune Scroll strapped to back & glowing rune orb! */
export function buildRyzeRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'ryze', 'heroicMale', '#294896', '#66c8ff', '#3a2b4a', '#5280e8', '#78f0ff', '#1c264a', { fierce: true });
  const scrollMat = ctx.pbr('rySc', '#e8d8b2', { metallic: 0.06, roughness: 0.65 });
  const runeG = ctx.glow('ryG', '#56d8ff');
  // Giant iconic Rune Scroll strapped diagonally across back!
  const scr = ctx.add(MeshBuilder.CreateCylinder(`ryScr_${uid}`, { diameter: 0.26, height: 1.25, tessellation: 10 }, scene), b.torsoNode, scrollMat);
  scr.position.set(0, 0.56, -0.32);
  scr.rotation.z = 0.42;
  ctx.add(MeshBuilder.CreateCylinder(`ryBeard_${uid}`, { diameterTop: 0.24, diameterBottom: 0.08, height: 0.34, tessellation: 6 }, scene), b.headNode, b.cloth).position.set(0, -0.02, 0.16);
  b.left.shoulder.rotation.set(-0.68, 0.2, -0.2);
  b.right.shoulder.rotation.set(-0.72, -0.2, 0.2);
  ctx.add(MeshBuilder.CreateSphere(`ryOrb_${uid}`, { diameter: 0.26 }, scene), b.right.handSocket, runeG);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg,
    motionStyle: 'caster', headHeight: 2.15, muzzleOffset: new Vector3(0, 1.35, 0.8), baseHoverY: 0, baseScale: 1.15, label: '符文法师·瑞兹',
  };
}

/** 13. XIN ZHAO (德邦总管·赵信) — Royal blue-gold Demacian spearman with high black ponytail, flowing sash & long gleaming Three-Talon Spear! */
export function buildXinZhaoRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const b = mkHero(ctx, 'xin', 'heroicMale', '#295cb8', '#f2cb58', '#1b3878', '#f2c4a6', '#66d8ff', '#1c1820', { fierce: true, cape: true, pauldronScale: 1.15 });
  const hair = ctx.pbr('xzH', '#1d1822', { metallic: 0.08, roughness: 0.46 });
  const spearG = ctx.glow('xzG', '#6bf0ff');
  ctx.add(MeshBuilder.CreateSphere(`xzHd_${uid}`, { diameterX: 0.45, diameterY: 0.36, diameterZ: 0.46 }, scene), b.headNode, hair).position.set(0, 0.32, -0.04);
  buildTaperedCurve(ctx, b.headNode, 'xinTail', [new Vector3(0, 0.42, -0.14), new Vector3(0, 0.56, -0.32), new Vector3(0, 0.14, -0.48)], 0.1, 0.03, hair, 8);
  b.right.shoulder.rotation.set(-0.48, 0.1, 0.22);
  const spear = buildHeroicPolearm(ctx, b.right.handSocket, { kind: 'spear', shaftLen: 1.82, shaftMat: b.trim, headMat: b.armor, glowMat: spearG });
  spear.rotation.set(Math.PI * 0.42, 0, -0.14);
  return {
    bodyGroup: b.bodyGroup, torsoNode: b.torsoNode, headNode: b.headNode, leftArm: b.left.shoulder, rightArm: b.right.shoulder,
    leftForearm: b.left.forearm, rightForearm: b.right.forearm, leftLeg: b.leftLeg, rightLeg: b.rightLeg, capeNode: b.capeNode,
    motionStyle: 'paladin', headHeight: 2.16, muzzleOffset: new Vector3(0, 1.32, 0.9), baseHoverY: 0, baseScale: 1.16, label: '德邦总管·赵信',
  };
}
