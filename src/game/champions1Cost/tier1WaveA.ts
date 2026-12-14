import { MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  buildArticulatedArm,
  buildArticulatedLeg,
  buildFlowingCape,
  buildHeroicSword,
  buildSculptedHead,
  buildSculptedTorso,
  buildTaperedCurve,
  type BespokeChampionRig,
  type SculptContext,
} from './sculptKit';

/**
 * 1. GAREN (德玛西亚之力·盖伦)
 * Broad-shouldered cobalt-and-gold royal paladin with towering winged pauldrons,
 * flowing royal cape, swept heroic dark-brown hair & massive sapphire-core greatsword!
 */
export function buildGarenRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`garenBody_${uid}`, scene);

  const steelBlue = ctx.pbr('gArmor', '#2f6ae8', { metallic: 0.72, roughness: 0.24, emissiveHex: '#1f4eb8', emissiveScale: 0.18, textureKind: 'armor' });
  const royalGold = ctx.pbr('gGold', '#ffd554', { metallic: 0.9, roughness: 0.18, emissiveHex: '#ffbf32', emissiveScale: 0.24 });
  const silverSteel = ctx.pbr('gSteel', '#e6effc', { metallic: 0.88, roughness: 0.18, emissiveHex: '#8ab8ff', emissiveScale: 0.12, textureKind: 'armor' });
  const navyCloth = ctx.pbr('gCloth', '#172c5e', { metallic: 0.08, roughness: 0.68, textureKind: 'cloth' });
  const hairMat = ctx.pbr('gHair', '#3a2419', { metallic: 0.06, roughness: 0.56 });
  const sapphGlow = ctx.glow('gRune', '#52dcff');

  const torsoNode = new TransformNode(`gTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.78, 0);

  buildSculptedTorso(ctx, torsoNode, 'heroicMale', steelBlue, navyCloth, royalGold);

  // Sculpted golden breastplate wing emblem + royal scarf collar
  const chestPlate = ctx.add(MeshBuilder.CreateBox(`gChest_${uid}`, { width: 0.54, height: 0.42, depth: 0.34 }, scene), torsoNode, silverSteel);
  chestPlate.position.set(0, 0.54, 0.06);
  const chestCrest = ctx.add(MeshBuilder.CreatePolyhedron(`gCrest_${uid}`, { type: 1, size: 0.16 }, scene), torsoNode, royalGold);
  chestCrest.position.set(0, 0.58, 0.24);
  chestCrest.scaling.set(1.3, 0.9, 0.45);
  const chestGem = ctx.add(MeshBuilder.CreateSphere(`gGem_${uid}`, { diameter: 0.1 }, scene), torsoNode, sapphGlow);
  chestGem.position.set(0, 0.58, 0.28);

  // Split Demacian armored tasset & royal front tabard
  const tabard = ctx.add(MeshBuilder.CreateBox(`gTab_${uid}`, { width: 0.24, height: 0.52, depth: 0.06 }, scene), torsoNode, navyCloth);
  tabard.position.set(0, -0.1, 0.22);
  const tabTrim = ctx.add(MeshBuilder.CreateBox(`gTabT_${uid}`, { width: 0.26, height: 0.07, depth: 0.07 }, scene), torsoNode, royalGold);
  tabTrim.position.set(0, -0.34, 0.23);

  // Billowing royal cape
  const capeNode = buildFlowingCape(ctx, torsoNode, {
    attachPos: new Vector3(0, 0.78, -0.22),
    topWidth: 0.58,
    bottomWidth: 0.86,
    length: 1.05,
    mainMat: navyCloth,
    trimMat: royalGold,
  });

  // Sculpted heroic head + swept brown hair
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#f0bfa0',
    eyeHex: '#52d6ff',
    browHex: '#3a2419',
    fierceBrows: true,
    scale: 1.0,
  });
  headNode.position.set(0, 0.88, 0.02);

  // Coiffed layered hair crown & side sweeps
  const hairCap = ctx.add(MeshBuilder.CreateSphere(`gHairCap_${uid}`, { diameterX: 0.46, diameterY: 0.34, diameterZ: 0.48, segments: 12 }, scene), headNode, hairMat);
  hairCap.position.set(0, 0.33, -0.04);
  for (let i = -2; i <= 2; i++) {
    const spike = ctx.add(MeshBuilder.CreateCylinder(`gHairS_${i}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.13, height: 0.26, tessellation: 6 }, scene), headNode, hairMat);
    spike.position.set(i * 0.08, 0.42, 0.12 - Math.abs(i) * 0.03);
    spike.rotation.set(-0.55, 0, -i * 0.22);
  }

  // Iconic MASSIVE winged Demacian pauldrons + arms
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.46, 0.68, 0),
    upperLen: 0.38,
    foreLen: 0.34,
    thickness: 0.2,
    upperMat: steelBlue,
    foreMat: silverSteel,
    handMat: royalGold,
    pauldronMat: steelBlue,
    pauldronTrimMat: royalGold,
    pauldronScale: 1.48,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.46, 0.68, 0),
    upperLen: 0.38,
    foreLen: 0.34,
    thickness: 0.2,
    upperMat: steelBlue,
    foreMat: silverSteel,
    handMat: royalGold,
    pauldronMat: steelBlue,
    pauldronTrimMat: royalGold,
    pauldronScale: 1.48,
  });

  // Winged gold crests rising off both pauldrons!
  for (const [side, arm] of [[-1, left.shoulder], [1, right.shoulder]] as const) {
    const wingPlate = ctx.add(MeshBuilder.CreateBox(`gPW_${side}_${uid}`, { width: 0.12, height: 0.32, depth: 0.34 }, scene), arm, royalGold);
    wingPlate.position.set(side * 0.16, 0.22, -0.02);
    wingPlate.rotation.z = -side * 0.35;
  }

  // Heroic rest guard pose + Colossal Demacian Greatsword
  right.shoulder.rotation.set(-0.45, 0.1, 0.28);
  left.shoulder.rotation.set(-0.22, 0, -0.22);
  const sword = buildHeroicSword(ctx, right.handSocket, {
    bladeLength: 1.52,
    bladeWidth: 0.26,
    bladeMat: silverSteel,
    hiltMat: royalGold,
    coreMat: sapphGlow,
  });
  sword.rotation.set(Math.PI * 0.44, 0, -0.14);
  sword.position.set(0, -0.02, 0.12);

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.18, 0.78, 0),
    thighLen: 0.38,
    shinLen: 0.4,
    thickness: 0.21,
    thighMat: navyCloth,
    bootMat: steelBlue,
    trimMat: royalGold,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.18, 0.78, 0),
    thighLen: 0.38,
    shinLen: 0.4,
    thickness: 0.21,
    thighMat: navyCloth,
    bootMat: steelBlue,
    trimMat: royalGold,
  });

  return {
    bodyGroup,
    torsoNode,
    headNode,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg,
    rightLeg,
    capeNode,
    motionStyle: 'paladin',
    headHeight: 2.18,
    muzzleOffset: new Vector3(0, 1.3, 0.75),
    baseHoverY: 0,
    baseScale: 1.18,
    label: '德玛西亚之力·盖伦',
  };
}

/**
 * 2. BRAUM / TANK (弗雷尔卓德之心·布隆)
 * Bare-chested muscular frost giant guardian with glowing frost tattoos,
 * iconic huge curving handlebar mustache & colossal ram-horned ice vault-door shield!
 */
export function buildBraumRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`braumBody_${uid}`, scene);

  const skinMat = ctx.pbr('bSkin', '#e0a47e', { metallic: 0.03, roughness: 0.56 });
  const frostMetal = ctx.pbr('bMetal', '#3a6ba8', { metallic: 0.76, roughness: 0.28, textureKind: 'armor' });
  const iceSilver = ctx.pbr('bIce', '#8ce4ff', { metallic: 0.55, roughness: 0.18, emissiveHex: '#48c8ff', emissiveScale: 0.32 });
  const goldMat = ctx.pbr('bGold', '#e8ba48', { metallic: 0.85, roughness: 0.24 });
  const furMat = ctx.pbr('bFur', '#d9e3ee', { metallic: 0.04, roughness: 0.82, textureKind: 'fur' });
  const trouserMat = ctx.pbr('bPants', '#25334a', { metallic: 0.08, roughness: 0.72, textureKind: 'cloth' });
  const mustMat = ctx.pbr('bMust', '#2d1c14', { metallic: 0.05, roughness: 0.52 });
  const frostGlow = ctx.glow('bGlow', '#66f0ff');

  const torsoNode = new TransformNode(`bTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.76, 0);

  // Bare muscular torso + Nordic frost-blue chest tattoo straps
  buildSculptedTorso(ctx, torsoNode, 'muscularBrawler', skinMat, trouserMat, goldMat);

  // Crossed diagonal leather + gold chest harness & glowing frost rune tattoos
  const strap = ctx.add(MeshBuilder.CreateBox(`bStrap_${uid}`, { width: 0.14, height: 0.88, depth: 0.58 }, scene), torsoNode, trouserMat);
  strap.position.set(0, 0.46, 0.02);
  strap.rotation.z = 0.52;
  for (const s of [-1, 1]) {
    const tat = ctx.add(MeshBuilder.CreateBox(`bTat_${s}_${uid}`, { width: 0.18, height: 0.07, depth: 0.04 }, scene), torsoNode, frostGlow);
    tat.position.set(s * 0.2, 0.58, 0.3);
    tat.rotation.z = s * 0.24;
  }

  // Warm heroic bald head + ICONIC HUGE CURLING HANDLEBAR MUSTACHE!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#e0a47e',
    eyeHex: '#5ee2ff',
    browHex: '#2d1c14',
    smile: true,
    scale: 1.04,
  });
  headNode.position.set(0, 0.88, 0.04);

  for (const side of [-1, 1]) {
    buildTaperedCurve(
      ctx,
      headNode,
      `braumStache_${side}`,
      [
        new Vector3(side * 0.02, 0.11, 0.24),
        new Vector3(side * 0.18, 0.08, 0.26),
        new Vector3(side * 0.36, 0.12, 0.21),
        new Vector3(side * 0.46, 0.22, 0.15),
      ],
      0.075,
      0.025,
      mustMat,
      10,
    );
  }

  // Muscular bare arms with leather-fur bracers
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.5, 0.68, 0),
    upperLen: 0.4,
    foreLen: 0.36,
    thickness: 0.24,
    upperMat: skinMat,
    foreMat: trouserMat,
    handMat: skinMat,
    pauldronMat: furMat,
    pauldronScale: 0.95,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.5, 0.68, 0),
    upperLen: 0.4,
    foreLen: 0.36,
    thickness: 0.24,
    upperMat: skinMat,
    foreMat: trouserMat,
    handMat: skinMat,
  });

  // COLOSSAL SCULPTED ICE-FORGED RAM VAULT-DOOR SHIELD on left arm (offset outward so Braum's chest & mustache shine!)
  left.shoulder.rotation.set(-0.52, 0.22, -0.32);
  right.shoulder.rotation.set(-0.28, -0.15, 0.26);
  const shieldRoot = new TransformNode(`bShield_${uid}`, scene);
  shieldRoot.parent = left.handSocket;
  shieldRoot.position.set(-0.24, 0.08, 0.26);
  shieldRoot.rotation.set(0.24, -0.38, 0.1);

  // Heavy beveled door slab
  ctx.add(MeshBuilder.CreateBox(`bDoor_${uid}`, { width: 1.02, height: 1.42, depth: 0.18 }, scene), shieldRoot, frostMetal);
  // Gold vaulted arch border
  ctx.add(MeshBuilder.CreateBox(`bDoorT_${uid}`, { width: 1.12, height: 0.14, depth: 0.22 }, scene), shieldRoot, goldMat).position.y = 0.68;
  ctx.add(MeshBuilder.CreateBox(`bDoorB_${uid}`, { width: 0.88, height: 0.14, depth: 0.22 }, scene), shieldRoot, goldMat).position.y = -0.68;
  // Glowing sculpted ice crystal core & ram head relief
  const ramCore = ctx.add(MeshBuilder.CreatePolyhedron(`bRamC_${uid}`, { type: 1, size: 0.28 }, scene), shieldRoot, iceSilver);
  ramCore.position.set(0, 0.12, 0.12);
  ramCore.scaling.set(1.1, 1.35, 0.55);
  // Twin iconic curved golden-ice Ram Horns jutting from the vault door!
  for (const s of [-1, 1]) {
    buildTaperedCurve(
      ctx,
      shieldRoot,
      `bRamHorn_${s}`,
      [
        new Vector3(s * 0.12, 0.28, 0.14),
        new Vector3(s * 0.42, 0.42, 0.2),
        new Vector3(s * 0.56, 0.22, 0.16),
        new Vector3(s * 0.44, 0.04, 0.14),
      ],
      0.09,
      0.025,
      goldMat,
      10,
    );
    const eye = ctx.add(MeshBuilder.CreateSphere(`bRamE_${s}_${uid}`, { diameter: 0.09 }, scene), shieldRoot, frostGlow);
    eye.position.set(s * 0.12, 0.14, 0.24);
  }

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.2, 0.76, 0),
    thighLen: 0.38,
    shinLen: 0.38,
    thickness: 0.24,
    thighMat: trouserMat,
    bootMat: furMat,
    trimMat: goldMat,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.2, 0.76, 0),
    thighLen: 0.38,
    shinLen: 0.38,
    thickness: 0.24,
    thighMat: trouserMat,
    bootMat: furMat,
    trimMat: goldMat,
  });

  return {
    bodyGroup,
    torsoNode,
    headNode,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg,
    rightLeg,
    motionStyle: 'paladin',
    headHeight: 2.18,
    muzzleOffset: new Vector3(0, 1.25, 0.8),
    baseHoverY: 0,
    baseScale: 1.18,
    label: '弗雷尔卓德之心·布隆',
  };
}

/**
 * 3. MALPHITE (熔岩巨兽·墨菲特)
 * ZERO human features! Monumental jagged volcanic obsidian-basalt mountain colossus
 * with glowing molten lava core fissures, jagged mountain-peak back crags & boulder fists!
 */
export function buildMalphiteRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`malphBody_${uid}`, scene);

  const basalt = ctx.pbr('mRock', '#453835', { metallic: 0.12, roughness: 0.88, textureKind: 'magma' });
  const granite = ctx.pbr('mRockL', '#6b564c', { metallic: 0.08, roughness: 0.85, textureKind: 'magma' });
  const magmaGlow = ctx.glow('mLava', '#ff6e1c');
  const hotCore = ctx.glow('mCore', '#ffd448');

  const torsoNode = new TransformNode(`mTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.72, 0);

  // Massive hunched faceted rock-mountain torso
  const mainBoulder = ctx.add(
    MeshBuilder.CreatePolyhedron(`mCoreRock_${uid}`, { type: 1, sizeX: 0.66, sizeY: 0.56, sizeZ: 0.54 }, scene),
    torsoNode,
    basalt,
  );
  mainBoulder.position.set(0, 0.48, 0);

  // Glowing molten magma heart + blazing surface volcanic fissures visible from isometric top-down!
  const lavaCore = ctx.add(MeshBuilder.CreatePolyhedron(`mLavaHeart_${uid}`, { type: 2, size: 0.48 }, scene), torsoNode, magmaGlow);
  lavaCore.position.set(0, 0.52, 0.16);
  for (const s of [-1, 1]) {
    const fissure = ctx.add(MeshBuilder.CreateBox(`mFis_${s}_${uid}`, { width: 0.46, height: 0.12, depth: 0.12 }, scene), torsoNode, hotCore);
    fissure.position.set(s * 0.26, 0.72, 0.22);
    fissure.rotation.set(0.2, s * 0.35, -s * 0.48);
  }
  const topVein = ctx.add(MeshBuilder.CreateTorus(`mTopVein_${uid}`, { diameter: 0.68, thickness: 0.075, tessellation: 12 }, scene), torsoNode, magmaGlow);
  topVein.position.set(0, 0.84, -0.06);
  topVein.rotation.x = 0.42;

  // Overlapping jagged basalt shoulder & mountain-peak dorsal crags
  const crags: Array<[number, number, number, number, number, number, number]> = [
    [0, 0.96, -0.18, 0.42, 0.58, 0.36, -0.25],
    [-0.44, 0.84, -0.06, 0.36, 0.46, 0.34, 0.35],
    [0.44, 0.84, -0.06, 0.36, 0.46, 0.34, -0.35],
    [0, 0.62, -0.44, 0.48, 0.4, 0.3, -0.45],
  ];
  crags.forEach(([x, y, z, sx, sy, sz, rz], idx) => {
    const crag = ctx.add(
      MeshBuilder.CreateCylinder(`mCrag_${idx}_${uid}`, { diameterTop: 0.06, diameterBottom: sx * 1.4, height: sy * 1.35, tessellation: 5 }, scene),
      torsoNode,
      idx % 2 === 0 ? granite : basalt,
    );
    crag.position.set(x, y, z);
    crag.rotation.set(-0.22, idx * 0.6, rz);
  });

  // Low-slung ferocious angular granite head crest embedded into front of mountain torso!
  const headNode = new TransformNode(`mHead_${uid}`, scene);
  headNode.parent = torsoNode;
  headNode.position.set(0, 0.52, 0.46);

  const brow = ctx.add(MeshBuilder.CreatePolyhedron(`mBrow_${uid}`, { type: 1, sizeX: 0.32, sizeY: 0.22, sizeZ: 0.28 }, scene), headNode, granite);
  brow.position.set(0, 0.08, 0.02);
  const jaw = ctx.add(MeshBuilder.CreateBox(`mJaw_${uid}`, { width: 0.42, height: 0.16, depth: 0.28 }, scene), headNode, basalt);
  jaw.position.set(0, -0.1, 0.04);
  for (const s of [-1, 1]) {
    const eye = ctx.add(MeshBuilder.CreateBox(`mEye_${s}_${uid}`, { width: 0.11, height: 0.055, depth: 0.06 }, scene), headNode, hotCore);
    eye.position.set(s * 0.12, 0.02, 0.18);
    eye.rotation.z = -s * 0.28;
  }

  // Colossal crushing granite boulder arms & glowing molten knuckles
  const leftArm = new TransformNode(`mArmL_${uid}`, scene);
  leftArm.parent = torsoNode;
  leftArm.position.set(-0.62, 0.56, 0.06);
  const rightArm = new TransformNode(`mArmR_${uid}`, scene);
  rightArm.parent = torsoNode;
  rightArm.position.set(0.62, 0.56, 0.06);

  for (const [side, arm] of [[-1, leftArm], [1, rightArm]] as const) {
    const sh = ctx.add(MeshBuilder.CreatePolyhedron(`mSh_${side}_${uid}`, { type: 1, size: 0.28 }, scene), arm, granite);
    sh.position.set(0, 0.02, 0);
    const upper = ctx.add(MeshBuilder.CreateCylinder(`mUA_${side}_${uid}`, { diameterTop: 0.28, diameterBottom: 0.22, height: 0.42, tessellation: 6 }, scene), arm, basalt);
    upper.position.set(side * 0.04, -0.24, 0.04);
    const fist = ctx.add(MeshBuilder.CreatePolyhedron(`mFist_${side}_${uid}`, { type: 1, size: 0.34 }, scene), arm, granite);
    fist.position.set(side * 0.06, -0.62, 0.12);
    const vein = ctx.add(MeshBuilder.CreateTorus(`mVein_${side}_${uid}`, { diameter: 0.34, thickness: 0.045, tessellation: 10 }, scene), arm, magmaGlow);
    vein.position.set(side * 0.06, -0.62, 0.12);
  }
  leftArm.rotation.set(-0.24, 0, -0.14);
  rightArm.rotation.set(-0.24, 0, 0.14);

  // Heavy segmented stone-pillar legs
  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.26, 0.72, 0),
    thighLen: 0.34,
    shinLen: 0.38,
    thickness: 0.28,
    thighMat: basalt,
    bootMat: granite,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.26, 0.72, 0),
    thighLen: 0.34,
    shinLen: 0.38,
    thickness: 0.28,
    thighMat: basalt,
    bootMat: granite,
  });

  return {
    bodyGroup,
    torsoNode,
    headNode,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    motionStyle: 'colossus',
    headHeight: 2.08,
    muzzleOffset: new Vector3(0, 1.15, 0.82),
    baseHoverY: 0,
    baseScale: 1.18,
    label: '熔岩巨兽·墨菲特',
  };
}

/**
 * 4. SORAKA (众星之子·索拉卡)
 * Graceful violet-skinned celestial priestess with pearl-gold forehead unicorn horn,
 * flowing silver-white hair, ivory-emerald robes & sculpted crescent-moon starlight staff!
 */
export function buildSorakaRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`sorakaBody_${uid}`, scene);

  const ivoryRobe = ctx.pbr('sRobe', '#f0ecf7', { metallic: 0.08, roughness: 0.56, textureKind: 'cloth' });
  const violetSkin = ctx.pbr('sSkin', '#b896e8', { metallic: 0.04, roughness: 0.54 });
  const celGold = ctx.pbr('sGold', '#f2cb5c', { metallic: 0.86, roughness: 0.22, emissiveHex: '#ffd866', emissiveScale: 0.18 });
  const emeraldSash = ctx.pbr('sSash', '#2eb888', { metallic: 0.14, roughness: 0.45, textureKind: 'cloth' });
  const silverHair = ctx.pbr('sHair', '#e8eef8', { metallic: 0.15, roughness: 0.38 });
  const starGlow = ctx.glow('sStar', '#7affd4');

  const torsoNode = new TransformNode(`sTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.82, 0);

  buildSculptedTorso(ctx, torsoNode, 'athleticFemale', ivoryRobe, emeraldSash, celGold);

  // Flowing pleated priestess skirt panels
  const skirt = ctx.add(
    MeshBuilder.CreateCylinder(`sSkirt_${uid}`, { diameterTop: 0.42, diameterBottom: 0.78, height: 0.84, tessellation: 14 }, scene),
    torsoNode,
    ivoryRobe,
  );
  skirt.position.set(0, -0.34, 0);
  const sashFront = ctx.add(MeshBuilder.CreateBox(`sSashF_${uid}`, { width: 0.2, height: 0.78, depth: 0.05 }, scene), torsoNode, emeraldSash);
  sashFront.position.set(0, -0.26, 0.32);
  sashFront.rotation.x = -0.18;

  // Celestial violet head + CURVED PEARL-GOLD UNICORN HORN + pointed elfin ears + cascading silver hair!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#b896e8',
    eyeHex: '#ffe266',
    browHex: '#d4ddf0',
    smile: true,
    scale: 0.96,
  });
  headNode.position.set(0, 0.82, 0.02);

  // Sculpted curving forehead unicorn horn!
  buildTaperedCurve(
    ctx,
    headNode,
    'sorakaHorn',
    [
      new Vector3(0, 0.32, 0.16),
      new Vector3(0, 0.5, 0.24),
      new Vector3(0, 0.72, 0.19),
    ],
    0.055,
    0.012,
    celGold,
    10,
  );

  // Delicate pointed celestial ears
  for (const s of [-1, 1]) {
    const ear = ctx.add(MeshBuilder.CreateCylinder(`sEar_${s}_${uid}`, { diameterTop: 0.015, diameterBottom: 0.09, height: 0.28, tessellation: 5 }, scene), headNode, violetSkin);
    ear.position.set(s * 0.24, 0.24, -0.02);
    ear.rotation.set(-0.2, 0, -s * 1.15);
  }

  // Flowing cascading silver-white hair
  const hairCrown = ctx.add(MeshBuilder.CreateSphere(`sHairC_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46, segments: 12 }, scene), headNode, silverHair);
  hairCrown.position.set(0, 0.3, -0.06);
  const capeNode = buildFlowingCape(ctx, headNode, {
    attachPos: new Vector3(0, 0.22, -0.16),
    topWidth: 0.4,
    bottomWidth: 0.58,
    length: 0.92,
    mainMat: silverHair,
  });

  // Graceful slender arms + Crescent Moon Starlight Staff
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.34, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.13,
    upperMat: violetSkin,
    foreMat: celGold,
    handMat: violetSkin,
    pauldronMat: celGold,
    pauldronScale: 0.65,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.34, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.13,
    upperMat: violetSkin,
    foreMat: celGold,
    handMat: violetSkin,
    pauldronMat: celGold,
    pauldronScale: 0.65,
  });
  right.shoulder.rotation.set(-0.52, 0, 0.18);
  left.shoulder.rotation.set(-0.26, 0, -0.2);

  // Iconic Sculpted Crescent-Moon Starlight Staff
  const staff = new TransformNode(`sStaff_${uid}`, scene);
  staff.parent = right.handSocket;
  staff.rotation.set(0.55, 0, 0);
  ctx.add(MeshBuilder.CreateCylinder(`sShaft_${uid}`, { diameter: 0.065, height: 1.78, tessellation: 10 }, scene), staff, celGold).position.y = 0.28;

  // Sculpted golden crescent finial cradling floating emerald star!
  buildTaperedCurve(
    ctx,
    staff,
    'sorakaCrescent',
    [
      new Vector3(-0.24, 1.38, 0),
      new Vector3(-0.18, 1.16, 0),
      new Vector3(0, 1.08, 0),
      new Vector3(0.2, 1.16, 0),
      new Vector3(0.28, 1.4, 0),
    ],
    0.045,
    0.03,
    celGold,
    10,
  );
  const floatStar = new TransformNode(`sStarOrb_${uid}`, scene);
  floatStar.parent = staff;
  floatStar.position.set(0, 1.34, 0);
  ctx.add(MeshBuilder.CreatePolyhedron(`sStarM_${uid}`, { type: 1, size: 0.15 }, scene), floatStar, starGlow);

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.14, 0.82, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.15,
    thighMat: violetSkin,
    bootMat: celGold,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.14, 0.82, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.15,
    thighMat: violetSkin,
    bootMat: celGold,
  });

  return {
    bodyGroup,
    torsoNode,
    headNode,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg,
    rightLeg,
    capeNode,
    floatProps: [floatStar],
    motionStyle: 'caster',
    headHeight: 2.1,
    muzzleOffset: new Vector3(0, 1.55, 0.65),
    baseHoverY: 0,
    baseScale: 1.15,
    label: '众星之子·索拉卡',
  };
}

/**
 * 5. ANNIE (黑暗之女·安妮)
 * Petite dark-flame prodigy with crimson gothic dress, iconic pink-crimson cat-ear headband,
 * cuddly stitched mini-Tibbers plush bear in left arm & swirling hovering fireball over right hand!
 */
export function buildAnnieRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`annieBody_${uid}`, scene);

  const dressMat = ctx.pbr('aDress', '#b81d48', { metallic: 0.08, roughness: 0.56, textureKind: 'cloth' });
  const plumMat = ctx.pbr('aPlum', '#3a183b', { metallic: 0.08, roughness: 0.62 });
  const skinMat = ctx.pbr('aSkin', '#fad4be', { metallic: 0.02, roughness: 0.58 });
  const hairMat = ctx.pbr('aHair', '#471e38', { metallic: 0.06, roughness: 0.48 });
  const bearMat = ctx.pbr('aBear', '#8c5330', { metallic: 0.04, roughness: 0.82, textureKind: 'fur' });
  const earGlow = ctx.pbr('aCatEar', '#ff3b72', { metallic: 0.18, roughness: 0.35, emissiveHex: '#ff2b68', emissiveScale: 0.25 });
  const fireOuter = ctx.glow('aFireO', '#ff641a', 0.85);
  const fireCore = ctx.glow('aFireC', '#ffe86b');

  const torsoNode = new TransformNode(`aTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.56, 0);

  buildSculptedTorso(ctx, torsoNode, 'petiteGirl', dressMat, plumMat);

  // Cute backpack behind dress
  const pack = ctx.add(MeshBuilder.CreateBox(`aPack_${uid}`, { width: 0.32, height: 0.34, depth: 0.18 }, scene), torsoNode, plumMat);
  pack.position.set(0, 0.36, -0.22);

  // Petite stylized head + bob haircut + ICONIC CAT-EAR HEADBAND!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#fad4be',
    eyeHex: '#ffaa2b',
    browHex: '#471e38',
    yordle: true,
    smile: true,
    scale: 1.0,
  });
  headNode.position.set(0, 0.64, 0.02);

  // Dark-plum layered bob hair + bangs
  const hairDome = ctx.add(MeshBuilder.CreateSphere(`aHairD_${uid}`, { diameterX: 0.56, diameterY: 0.46, diameterZ: 0.54, segments: 12 }, scene), headNode, hairMat);
  hairDome.position.set(0, 0.28, -0.05);
  for (const s of [-1, 1]) {
    const sideBob = ctx.add(MeshBuilder.CreateSphere(`aBob_${s}_${uid}`, { diameterX: 0.16, diameterY: 0.34, diameterZ: 0.22 }, scene), headNode, hairMat);
    sideBob.position.set(s * 0.24, 0.14, 0.04);
    // Iconic pink-crimson cat ears on headband!
    const catEar = ctx.add(MeshBuilder.CreateCylinder(`aCE_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.18, height: 0.26, tessellation: 4 }, scene), headNode, earGlow);
    catEar.position.set(s * 0.18, 0.52, 0.02);
    catEar.rotation.z = -s * 0.26;
  }

  // Petite arms
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.28, 0.52, 0),
    upperLen: 0.25,
    foreLen: 0.24,
    thickness: 0.12,
    upperMat: dressMat,
    foreMat: skinMat,
    handMat: skinMat,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.28, 0.52, 0),
    upperLen: 0.25,
    foreLen: 0.24,
    thickness: 0.12,
    upperMat: dressMat,
    foreMat: skinMat,
    handMat: skinMat,
  });
  left.shoulder.rotation.set(-0.55, 0.25, -0.15);
  right.shoulder.rotation.set(-0.92, -0.18, 0.25);

  // Adorable mini plush bear (Tibbers doll!) clutched in left hand
  const bear = new TransformNode(`aMiniTib_${uid}`, scene);
  bear.parent = left.handSocket;
  bear.position.set(0.02, -0.1, 0.06);
  ctx.add(MeshBuilder.CreateSphere(`aBearB_${uid}`, { diameter: 0.24 }, scene), bear, bearMat);
  ctx.add(MeshBuilder.CreateSphere(`aBearH_${uid}`, { diameter: 0.22 }, scene), bear, bearMat).position.y = 0.18;
  for (const s of [-1, 1]) {
    ctx.add(MeshBuilder.CreateSphere(`aBearE_${s}_${uid}`, { diameter: 0.08 }, scene), bear, bearMat).position.set(s * 0.09, 0.28, 0);
    ctx.add(MeshBuilder.CreateSphere(`aBearEye_${s}_${uid}`, { diameter: 0.04 }, scene), bear, fireCore).position.set(s * 0.05, 0.2, 0.1);
  }

  // Swirling hovering flame orb above right hand!
  const fireOrb = new TransformNode(`aFireOrb_${uid}`, scene);
  fireOrb.parent = right.handSocket;
  fireOrb.position.set(0.02, 0.12, 0.14);
  ctx.add(MeshBuilder.CreateSphere(`aFireIn_${uid}`, { diameter: 0.22, segments: 10 }, scene), fireOrb, fireCore);
  ctx.add(MeshBuilder.CreateTorus(`aFireRing_${uid}`, { diameter: 0.34, thickness: 0.055, tessellation: 14 }, scene), fireOrb, fireOuter).rotation.x = 0.6;

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.12, 0.56, 0),
    thighLen: 0.27,
    shinLen: 0.29,
    thickness: 0.12,
    thighMat: skinMat,
    bootMat: plumMat,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.12, 0.56, 0),
    thighLen: 0.27,
    shinLen: 0.29,
    thickness: 0.12,
    thighMat: skinMat,
    bootMat: plumMat,
  });

  return {
    bodyGroup,
    torsoNode,
    headNode,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg,
    rightLeg,
    orbitNode: fireOrb,
    motionStyle: 'caster',
    headHeight: 1.72,
    muzzleOffset: new Vector3(0, 1.05, 0.62),
    baseHoverY: 0,
    baseScale: 1.1,
    label: '黑暗之女·安妮',
  };
}

/**
 * 6. POPPY (圣锤之毅·波比)
 * Compact blue-skinned Yordle knight with twin flaring golden-blonde pigtails,
 * gilded Demacian armor & an oversized ornate golden Keeper's Warhammer!
 */
export function buildPoppyRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`poppyBody_${uid}`, scene);

  const cobaltArmor = ctx.pbr('pArmor', '#2f66cc', { metallic: 0.72, roughness: 0.28, textureKind: 'armor' });
  const goldMat = ctx.pbr('pGold', '#f5cb4c', { metallic: 0.88, roughness: 0.2, emissiveHex: '#ffbe30', emissiveScale: 0.16 });
  const steelMat = ctx.pbr('pSteel', '#c8d6eb', { metallic: 0.85, roughness: 0.24, textureKind: 'armor' });
  const blondeHair = ctx.pbr('pHair', '#ffe26a', { metallic: 0.12, roughness: 0.42 });
  const yordleSkin = ctx.pbr('pSkin', '#7ea6f2', { metallic: 0.04, roughness: 0.56 });
  const hammerGlow = ctx.glow('pGlow', '#fff07c');

  const torsoNode = new TransformNode(`pTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.52, 0);

  buildSculptedTorso(ctx, torsoNode, 'petiteYordle', cobaltArmor, steelMat, goldMat);

  // Flared armored tasset skirt
  const tasset = ctx.add(MeshBuilder.CreateCylinder(`pTas_${uid}`, { diameterTop: 0.44, diameterBottom: 0.66, height: 0.34, tessellation: 10 }, scene), torsoNode, cobaltArmor);
  tasset.position.set(0, -0.06, 0);

  // Cute Yordle head + pointed ears + ICONIC TWIN FLARED GOLDEN PIGTAILS!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#7ea6f2',
    eyeHex: '#ffbe36',
    browHex: '#d8a62a',
    yordle: true,
    fierceBrows: true,
    scale: 1.04,
  });
  headNode.position.set(0, 0.62, 0.02);

  const hairCap = ctx.add(MeshBuilder.CreateSphere(`pHairC_${uid}`, { diameterX: 0.58, diameterY: 0.42, diameterZ: 0.54, segments: 12 }, scene), headNode, blondeHair);
  hairCap.position.set(0, 0.34, -0.04);

  for (const s of [-1, 1]) {
    // Pointed Yordle ear
    const ear = ctx.add(MeshBuilder.CreateCylinder(`pEar_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.12, height: 0.32, tessellation: 5 }, scene), headNode, yordleSkin);
    ear.position.set(s * 0.3, 0.24, 0);
    ear.rotation.z = -s * 1.2;

    // Towering flared golden twin pigtail!
    buildTaperedCurve(
      ctx,
      headNode,
      `poppyTail_${s}`,
      [
        new Vector3(s * 0.24, 0.42, -0.04),
        new Vector3(s * 0.48, 0.64, -0.1),
        new Vector3(s * 0.62, 0.38, -0.18),
        new Vector3(s * 0.54, 0.06, -0.16),
      ],
      0.11,
      0.16,
      blondeHair,
      10,
    );
    const ribbon = ctx.add(MeshBuilder.CreateTorus(`pRib_${s}_${uid}`, { diameter: 0.18, thickness: 0.045, tessellation: 10 }, scene), headNode, cobaltArmor);
    ribbon.position.set(s * 0.3, 0.48, -0.06);
  }

  // Sturdy armored Yordle arms
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.34, 0.5, 0),
    upperLen: 0.24,
    foreLen: 0.24,
    thickness: 0.14,
    upperMat: cobaltArmor,
    foreMat: steelMat,
    handMat: goldMat,
    pauldronMat: goldMat,
    pauldronScale: 0.88,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.34, 0.5, 0),
    upperLen: 0.24,
    foreLen: 0.24,
    thickness: 0.14,
    upperMat: cobaltArmor,
    foreMat: steelMat,
    handMat: goldMat,
    pauldronMat: goldMat,
    pauldronScale: 0.88,
  });
  right.shoulder.rotation.set(-0.55, 0.15, 0.25);
  left.shoulder.rotation.set(-0.32, 0, -0.2);

  // GARGANTUAN ORNATE KEEPER'S WARHAMMER!
  const hammer = new TransformNode(`pHammer_${uid}`, scene);
  hammer.parent = right.handSocket;
  hammer.rotation.set(Math.PI * 0.45, 0, -0.18);
  ctx.add(MeshBuilder.CreateCylinder(`pShaft_${uid}`, { diameter: 0.085, height: 1.56, tessellation: 10 }, scene), hammer, steelMat).position.y = 0.42;

  const hHead = ctx.add(MeshBuilder.CreateCylinder(`pHeadH_${uid}`, { diameter: 0.58, height: 0.92, tessellation: 8 }, scene), hammer, goldMat);
  hHead.position.y = 1.18;
  hHead.rotation.z = Math.PI * 0.5;
  for (const s of [-1, 1]) {
    const face = ctx.add(MeshBuilder.CreateCylinder(`pFace_${s}_${uid}`, { diameter: 0.48, height: 0.08, tessellation: 8 }, scene), hammer, hammerGlow);
    face.position.set(s * 0.48, 1.18, 0);
    face.rotation.z = Math.PI * 0.5;
  }

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.14, 0.52, 0),
    thighLen: 0.25,
    shinLen: 0.27,
    thickness: 0.16,
    thighMat: steelMat,
    bootMat: cobaltArmor,
    trimMat: goldMat,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.14, 0.52, 0),
    thighLen: 0.25,
    shinLen: 0.27,
    thickness: 0.16,
    thighMat: steelMat,
    bootMat: cobaltArmor,
    trimMat: goldMat,
  });

  return {
    bodyGroup,
    torsoNode,
    headNode,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg,
    rightLeg,
    motionStyle: 'paladin',
    headHeight: 1.72,
    muzzleOffset: new Vector3(0, 1.05, 0.72),
    baseHoverY: 0,
    baseScale: 1.1,
    label: '圣锤之毅·波比',
  };
}

/**
 * 7. TRISTANA (麦林炮手·崔丝塔娜)
 * Spirited blue-skinned Yordle gunner with large expressive pointed ears, fluffy white hair tuft,
 * brass pilot goggles on forehead & chunky iconic brass-and-gunmetal Dragon-Mouth Hand Cannon!
 */
export function buildTristanaRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`tristBody_${uid}`, scene);

  const leatherArmor = ctx.pbr('tLeather', '#3c4d7a', { metallic: 0.22, roughness: 0.55, textureKind: 'cloth' });
  const brassMat = ctx.pbr('tBrass', '#e6a838', { metallic: 0.85, roughness: 0.24 });
  const gunmetal = ctx.pbr('tGun', '#2d3546', { metallic: 0.78, roughness: 0.3, textureKind: 'armor' });
  const scarfMat = ctx.pbr('tScarf', '#d9483b', { metallic: 0.06, roughness: 0.62 });
  const whiteHair = ctx.pbr('tHair', '#f2f6ff', { metallic: 0.08, roughness: 0.44 });
  const yordleSkin = ctx.pbr('tSkin', '#759ef2', { metallic: 0.04, roughness: 0.54 });
  const muzzleGlow = ctx.glow('tGlow', '#ff9624');
  const lensGlow = ctx.glow('tLens', '#56e8ff');

  const torsoNode = new TransformNode(`tTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.52, 0);

  buildSculptedTorso(ctx, torsoNode, 'petiteYordle', leatherArmor, brassMat);

  // Adventurer scarf around neck
  const scarf = ctx.add(MeshBuilder.CreateTorus(`tScarfRing_${uid}`, { diameter: 0.36, thickness: 0.08, tessellation: 14 }, scene), torsoNode, scarfMat);
  scarf.position.set(0, 0.58, 0);
  const capeNode = buildFlowingCape(ctx, torsoNode, {
    attachPos: new Vector3(0, 0.54, -0.18),
    topWidth: 0.2,
    bottomWidth: 0.28,
    length: 0.54,
    mainMat: scarfMat,
  });

  // Expressive Yordle head + LARGE POINTED EARS + WHITE FLUFFY HAIR + BRASS PILOT GOGGLES!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#759ef2',
    eyeHex: '#ffad38',
    browHex: '#e0e8f8',
    yordle: true,
    smile: true,
    scale: 1.04,
  });
  headNode.position.set(0, 0.62, 0.02);

  // Fluffy snow-white hair swept back + top tuft
  const hairCap = ctx.add(MeshBuilder.CreateSphere(`tHairC_${uid}`, { diameterX: 0.58, diameterY: 0.44, diameterZ: 0.56, segments: 12 }, scene), headNode, whiteHair);
  hairCap.position.set(0, 0.34, -0.06);
  const tuft = ctx.add(MeshBuilder.CreateCylinder(`tTuft_${uid}`, { diameterTop: 0.03, diameterBottom: 0.22, height: 0.32, tessellation: 6 }, scene), headNode, whiteHair);
  tuft.position.set(0, 0.56, -0.02);
  tuft.rotation.x = -0.45;

  // Large signature wide-angled Yordle ears!
  for (const s of [-1, 1]) {
    const ear = ctx.add(MeshBuilder.CreateCylinder(`tEar_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.15, height: 0.46, tessellation: 5 }, scene), headNode, yordleSkin);
    ear.position.set(s * 0.36, 0.26, -0.02);
    ear.rotation.set(-0.15, 0, -s * 1.18);
    // Brass pilot goggles pushed up on forehead!
    const rim = ctx.add(MeshBuilder.CreateTorus(`tGog_${s}_${uid}`, { diameter: 0.16, thickness: 0.036, tessellation: 12 }, scene), headNode, brassMat);
    rim.position.set(s * 0.12, 0.4, 0.22);
    rim.rotation.x = -0.35;
    const lens = ctx.add(MeshBuilder.CreateCylinder(`tLens_${s}_${uid}`, { diameter: 0.12, height: 0.03, tessellation: 10 }, scene), headNode, lensGlow);
    lens.position.set(s * 0.12, 0.4, 0.23);
    lens.rotation.x = Math.PI * 0.5 - 0.35;
  }

  // Agile gunner arms hoisting Dragon-Mouth Hand Cannon!
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.32, 0.48, 0),
    upperLen: 0.24,
    foreLen: 0.22,
    thickness: 0.13,
    upperMat: leatherArmor,
    foreMat: brassMat,
    handMat: yordleSkin,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.32, 0.48, 0),
    upperLen: 0.24,
    foreLen: 0.22,
    thickness: 0.13,
    upperMat: leatherArmor,
    foreMat: brassMat,
    handMat: yordleSkin,
  });
  right.shoulder.rotation.set(-0.78, -0.1, 0.12);
  left.shoulder.rotation.set(-0.72, 0.35, -0.1);

  // CHUNKY ICONIC BRASS & GUNMETAL DRAGON-MOUTH HAND CANNON aimed forward (+Z)!
  const cannon = new TransformNode(`tCannon_${uid}`, scene);
  cannon.parent = right.handSocket;
  cannon.position.set(-0.04, 0.06, 0.22);
  cannon.rotation.set(Math.PI * 0.5 + 0.72, 0, 0);

  ctx.add(MeshBuilder.CreateCylinder(`tBarrel_${uid}`, { diameterTop: 0.42, diameterBottom: 0.28, height: 1.05, tessellation: 12 }, scene), cannon, gunmetal).position.y = 0.34;
  // Brass muzzle crown & glowing magma barrel core
  ctx.add(MeshBuilder.CreateTorus(`tMuzRing_${uid}`, { diameter: 0.46, thickness: 0.075, tessellation: 14 }, scene), cannon, brassMat).position.y = 0.84;
  ctx.add(MeshBuilder.CreateCylinder(`tMuzCore_${uid}`, { diameter: 0.34, height: 0.1, tessellation: 12 }, scene), cannon, muzzleGlow).position.y = 0.87;
  // Twin brass cannon bands & ammo bomb sphere
  ctx.add(MeshBuilder.CreateTorus(`tBand_${uid}`, { diameter: 0.35, thickness: 0.055, tessellation: 12 }, scene), cannon, brassMat).position.y = 0.26;
  ctx.add(MeshBuilder.CreateSphere(`tBomb_${uid}`, { diameter: 0.24 }, scene), cannon, gunmetal).position.set(0.22, 0.22, -0.06);

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.14, 0.52, 0),
    thighLen: 0.25,
    shinLen: 0.27,
    thickness: 0.14,
    thighMat: leatherArmor,
    bootMat: gunmetal,
    trimMat: brassMat,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.14, 0.52, 0),
    thighLen: 0.25,
    shinLen: 0.27,
    thickness: 0.14,
    thighMat: leatherArmor,
    bootMat: gunmetal,
    trimMat: brassMat,
  });

  return {
    bodyGroup,
    torsoNode,
    headNode,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg,
    rightLeg,
    capeNode,
    motionStyle: 'agile',
    headHeight: 1.72,
    muzzleOffset: new Vector3(0, 0.95, 0.95),
    baseHoverY: 0,
    baseScale: 1.09,
    label: '麦林炮手·崔丝塔娜',
  };
}
