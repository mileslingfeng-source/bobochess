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
 * 8. KAYLE (正义天使·凯尔)
 * Levitating Seraphic Valkyrie with golden winged helm, glowing halo,
 * 6 sculpted layered golden-feather wings (3 pairs!) & twin blazing solar longswords!
 */
export function buildKayleRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`kayleBody_${uid}`, scene);

  const valkGold = ctx.pbr('kGold', '#f5cb52', { metallic: 0.88, roughness: 0.2, emissiveHex: '#ffb92e', emissiveScale: 0.16 });
  const ivoryPlate = ctx.pbr('kIvory', '#f2eff8', { metallic: 0.6, roughness: 0.28, textureKind: 'armor' });
  const royalViolet = ctx.pbr('kViolet', '#482870', { metallic: 0.16, roughness: 0.56, textureKind: 'cloth' });
  const blondeHair = ctx.pbr('kHair', '#f7dc7a', { metallic: 0.12, roughness: 0.4 });
  const flameGlow = ctx.glow('kFlame', '#ffbe32');
  const wingGlow = ctx.glow('kWing', '#fff2a8', 0.92);

  const torsoNode = new TransformNode(`kTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.84, 0);

  buildSculptedTorso(ctx, torsoNode, 'athleticFemale', ivoryPlate, royalViolet, valkGold);

  // Flowing crimson-violet & gold Valkyrie loincloth + back cape
  const frontCloth = ctx.add(MeshBuilder.CreateBox(`kLoin_${uid}`, { width: 0.22, height: 0.62, depth: 0.05 }, scene), torsoNode, royalViolet);
  frontCloth.position.set(0, -0.22, 0.2);
  frontCloth.rotation.x = -0.1;

  const capeNode = buildFlowingCape(ctx, torsoNode, {
    attachPos: new Vector3(0, 0.72, -0.18),
    topWidth: 0.4,
    bottomWidth: 0.64,
    length: 0.95,
    mainMat: royalViolet,
    trimMat: valkGold,
  });

  // SIX SCULPTED LAYERED GOLDEN-FEATHER WINGS (3 pairs fanning gracefully behind back!)
  const wingLeft = new TransformNode(`kWingL_${uid}`, scene);
  wingLeft.parent = torsoNode;
  wingLeft.position.set(-0.18, 0.6, -0.22);
  const wingRight = new TransformNode(`kWingR_${uid}`, scene);
  wingRight.parent = torsoNode;
  wingRight.position.set(0.18, 0.6, -0.22);

  for (const [side, wRoot] of [[-1, wingLeft], [1, wingRight]] as const) {
    // 3 distinct angel wing tiers per side (Upper majestic, Mid spread, Lower trailing)
    const tiers = [
      { yOff: 0.24, zRot: 0.48, span: 1.12, count: 4 },
      { yOff: 0.0, zRot: 0.12, span: 0.95, count: 4 },
      { yOff: -0.26, zRot: -0.34, span: 0.76, count: 3 },
    ];
    tiers.forEach((tier, tIdx) => {
      const wingArm = new TransformNode(`kWT_${side}_${tIdx}_${uid}`, scene);
      wingArm.parent = wRoot;
      wingArm.position.set(0, tier.yOff, 0);
      wingArm.rotation.z = side * tier.zRot;
      // Golden wing spine
      const spine = ctx.add(
        MeshBuilder.CreateBox(`kWS_${side}_${tIdx}_${uid}`, { width: tier.span * 0.72, height: 0.065, depth: 0.055 }, scene),
        wingArm,
        valkGold,
      );
      spine.position.set(side * tier.span * 0.36, 0, 0);
      // Individual sculpted luminous pinion feathers fanned smoothly together!
      for (let f = 0; f < tier.count; f++) {
        const frac = f / Math.max(1, tier.count - 1);
        const fLen = tier.span * (0.48 + frac * 0.46);
        const feather = ctx.add(
          MeshBuilder.CreateBox(`kWF_${side}_${tIdx}_${f}_${uid}`, { width: fLen, height: 0.16, depth: 0.032 }, scene),
          wingArm,
          f % 2 === 0 ? wingGlow : valkGold,
        );
        feather.position.set(side * (0.24 + frac * tier.span * 0.46), -0.07 - frac * 0.13, -0.015 * f);
        feather.rotation.z = side * (-0.14 - frac * 0.22);
      }
    });
  }

  // Sculpted Valkyrie head + Golden Winged Crown Helm + Floating Angelic Halo
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#f5ccb0',
    eyeHex: '#ffe66b',
    browHex: '#d6a438',
    fierceBrows: true,
    scale: 0.96,
  });
  headNode.position.set(0, 0.82, 0.02);

  const helm = ctx.add(MeshBuilder.CreateSphere(`kHelm_${uid}`, { diameterX: 0.44, diameterY: 0.36, diameterZ: 0.46, segments: 12 }, scene), headNode, valkGold);
  helm.position.set(0, 0.33, -0.02);
  for (const s of [-1, 1]) {
    const hWing = ctx.add(MeshBuilder.CreateBox(`kHW_${s}_${uid}`, { width: 0.06, height: 0.26, depth: 0.24 }, scene), headNode, valkGold);
    hWing.position.set(s * 0.24, 0.36, -0.04);
    hWing.rotation.set(0.28, -s * 0.3, -s * 0.28);
  }
  const hairBack = ctx.add(MeshBuilder.CreateCylinder(`kHairB_${uid}`, { diameterTop: 0.26, diameterBottom: 0.36, height: 0.52, tessellation: 10 }, scene), headNode, blondeHair);
  hairBack.position.set(0, 0.06, -0.18);
  hairBack.rotation.x = 0.22;

  const halo = ctx.add(MeshBuilder.CreateTorus(`kHalo_${uid}`, { diameter: 0.56, thickness: 0.04, tessellation: 20 }, scene), headNode, flameGlow);
  halo.position.set(0, 0.62, -0.04);
  halo.rotation.x = 0.2;

  // Dual-wielding TWIN BLAZING SOLAR LONGSWORDS!
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.36, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.14,
    upperMat: ivoryPlate,
    foreMat: valkGold,
    handMat: valkGold,
    pauldronMat: valkGold,
    pauldronScale: 0.92,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.36, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.14,
    upperMat: ivoryPlate,
    foreMat: valkGold,
    handMat: valkGold,
    pauldronMat: valkGold,
    pauldronScale: 0.92,
  });
  left.shoulder.rotation.set(-0.42, 0.12, -0.25);
  right.shoulder.rotation.set(-0.55, -0.12, 0.25);

  for (const [side, hand] of [[-1, left.handSocket], [1, right.handSocket]] as const) {
    const sw = buildHeroicSword(ctx, hand, {
      bladeLength: 1.18,
      bladeWidth: 0.15,
      bladeMat: valkGold,
      hiltMat: ivoryPlate,
      coreMat: flameGlow,
    });
    sw.rotation.set(Math.PI * 0.42, 0, side * -0.16);
  }

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.14, 0.84, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.15,
    thighMat: royalViolet,
    bootMat: valkGold,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.14, 0.84, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.15,
    thighMat: royalViolet,
    bootMat: valkGold,
  });
  leftLeg.rotation.x = 0.16;
  rightLeg.rotation.x = 0.28;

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
    wingLeft,
    wingRight,
    motionStyle: 'levitating',
    headHeight: 2.38,
    muzzleOffset: new Vector3(0, 1.5, 0.72),
    baseHoverY: 0.3,
    baseScale: 1.14,
    label: '正义天使·凯尔',
  };
}

/**
 * 9. WARWICK (祖安怒兽·沃里克)
 * ZERO human features! Feral cyber-alchemical Zaunite werewolf with elongated fanged snout,
 * swept wolf ears, glowing neon-emerald glass alchemy tank + brass pipes bolted onto his back,
 * razor-sharp augmented beast claws & thrashing furred wolf tail!
 */
export function buildWarwickRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`wwBody_${uid}`, scene);

  const wolfFur = ctx.pbr('wFur', '#3b4a4c', { metallic: 0.08, roughness: 0.76, textureKind: 'fur' });
  const maneFur = ctx.pbr('wMane', '#5c6b66', { metallic: 0.06, roughness: 0.8, textureKind: 'fur' });
  const brassChem = ctx.pbr('wBrass', '#b58438', { metallic: 0.84, roughness: 0.28, textureKind: 'armor' });
  const darkSteel = ctx.pbr('wSteel', '#252d36', { metallic: 0.78, roughness: 0.32 });
  const chemGlow = ctx.glow('wChem', '#36ff7e');
  const eyeGlow = ctx.glow('wEye', '#ff3648');
  const fangMat = ctx.glow('wFang', '#f5f8ff');

  const torsoNode = new TransformNode(`wTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.74, 0);
  torsoNode.rotation.x = 0.22; // Predatory hunched werewolf posture!

  buildSculptedTorso(ctx, torsoNode, 'muscularBrawler', wolfFur, darkSteel, brassChem);

  // Shaggy beast mane around hunched upper shoulders
  const mane = ctx.add(MeshBuilder.CreateSphere(`wManeS_${uid}`, { diameterX: 0.86, diameterY: 0.44, diameterZ: 0.66, segments: 10 }, scene), torsoNode, maneFur);
  mane.position.set(0, 0.72, -0.02);

  // ICONIC ZAUNITE NEON-EMERALD GLASS CHEM-TANK + BRASS PIPES BOLTED TO BACK!
  const chemTank = ctx.add(MeshBuilder.CreateCylinder(`wTank_${uid}`, { diameter: 0.36, height: 0.68, tessellation: 14 }, scene), torsoNode, chemGlow);
  chemTank.position.set(0, 0.62, -0.44);
  chemTank.rotation.x = -0.25;
  for (const yOff of [-0.32, 0.32]) {
    const cap = ctx.add(MeshBuilder.CreateCylinder(`wCap_${yOff}_${uid}`, { diameter: 0.42, height: 0.1, tessellation: 12 }, scene), torsoNode, brassChem);
    cap.position.set(0, 0.62 + yOff * 0.94, -0.44 - yOff * 0.22);
    cap.rotation.x = -0.25;
  }
  // Curved brass injector tubes curving from back tank into wolf neck!
  for (const s of [-1, 1]) {
    buildTaperedCurve(
      ctx,
      torsoNode,
      `wwPipe_${s}`,
      [
        new Vector3(s * 0.14, 0.86, -0.36),
        new Vector3(s * 0.28, 1.02, -0.14),
        new Vector3(s * 0.16, 0.82, 0.08),
      ],
      0.04,
      0.032,
      brassChem,
      8,
    );
  }

  // TRUE SCULPTED FERAL WOLF HEAD (elongated muzzle, snarling crimson eyes, bared fangs, wolf ears!)
  const headNode = new TransformNode(`wHead_${uid}`, scene);
  headNode.parent = torsoNode;
  headNode.position.set(0, 0.86, 0.24);
  headNode.rotation.x = -0.18;

  ctx.add(MeshBuilder.CreateSphere(`wSkull_${uid}`, { diameterX: 0.48, diameterY: 0.42, diameterZ: 0.52, segments: 12 }, scene), headNode, wolfFur).position.set(0, 0.18, 0);
  // Elongated lupine snout + dark wolf nose
  const snout = ctx.add(MeshBuilder.CreateCylinder(`wSnout_${uid}`, { diameterTop: 0.18, diameterBottom: 0.32, height: 0.44, tessellation: 8 }, scene), headNode, wolfFur);
  snout.position.set(0, 0.12, 0.32);
  snout.rotation.x = Math.PI * 0.52;
  ctx.add(MeshBuilder.CreateSphere(`wNose_${uid}`, { diameter: 0.11 }, scene), headNode, darkSteel).position.set(0, 0.15, 0.54);
  // Lower snarling jaw + bared white fangs!
  const jaw = ctx.add(MeshBuilder.CreateBox(`wJaw_${uid}`, { width: 0.22, height: 0.1, depth: 0.34 }, scene), headNode, wolfFur);
  jaw.position.set(0, 0.0, 0.28);
  jaw.rotation.x = 0.24;
  for (const s of [-1, 1]) {
    const fang = ctx.add(MeshBuilder.CreateCylinder(`wFang_${s}_${uid}`, { diameterTop: 0.01, diameterBottom: 0.055, height: 0.14, tessellation: 4 }, scene), headNode, fangMat);
    fang.position.set(s * 0.08, 0.04, 0.44);
    fang.rotation.x = Math.PI;
    // Glowing fierce wolf eyes
    const eye = ctx.add(MeshBuilder.CreateBox(`wEye_${s}_${uid}`, { width: 0.1, height: 0.05, depth: 0.06 }, scene), headNode, eyeGlow);
    eye.position.set(s * 0.13, 0.24, 0.21);
    eye.rotation.z = -s * 0.3;
    // Swept pointed wolf ears!
    const ear = ctx.add(MeshBuilder.CreateCylinder(`wEar_${s}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.16, height: 0.4, tessellation: 5 }, scene), headNode, maneFur);
    ear.position.set(s * 0.2, 0.46, -0.06);
    ear.rotation.set(-0.35, 0, -s * 0.34);
  }

  // Thrashing furred wolf tail
  const tailNode = new TransformNode(`wTail_${uid}`, scene);
  tailNode.parent = torsoNode;
  tailNode.position.set(0, 0.12, -0.28);
  buildTaperedCurve(
    ctx,
    tailNode,
    'wwTail',
    [new Vector3(0, 0, 0), new Vector3(0, -0.06, -0.36), new Vector3(0, 0.14, -0.74)],
    0.13,
    0.04,
    maneFur,
    8,
  );

  // Muscular werewolf arms + AUGMENTED GLOWING EMERALD STEEL BEAST CLAWS!
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.48, 0.64, 0.04),
    upperLen: 0.4,
    foreLen: 0.38,
    thickness: 0.22,
    upperMat: wolfFur,
    foreMat: darkSteel,
    handMat: brassChem,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.48, 0.64, 0.04),
    upperLen: 0.4,
    foreLen: 0.38,
    thickness: 0.22,
    upperMat: wolfFur,
    foreMat: darkSteel,
    handMat: brassChem,
  });
  left.shoulder.rotation.set(-0.52, 0.18, -0.2);
  right.shoulder.rotation.set(-0.52, -0.18, 0.2);

  for (const [side, hand] of [[-1, left.handSocket], [1, right.handSocket]] as const) {
    for (let c = -1; c <= 1; c++) {
      const claw = ctx.add(
        MeshBuilder.CreateCylinder(`wClaw_${side}_${c}_${uid}`, { diameterTop: 0.012, diameterBottom: 0.052, height: 0.46, tessellation: 4 }, scene),
        hand,
        chemGlow,
      );
      claw.position.set(c * 0.075, -0.16, 0.14);
      claw.rotation.x = Math.PI * 0.72;
    }
  }

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.2, 0.74, 0),
    thighLen: 0.36,
    shinLen: 0.38,
    thickness: 0.22,
    thighMat: wolfFur,
    bootMat: darkSteel,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.2, 0.74, 0),
    thighLen: 0.36,
    shinLen: 0.38,
    thickness: 0.22,
    thighMat: wolfFur,
    bootMat: darkSteel,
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
    tailNode,
    motionStyle: 'feral',
    headHeight: 2.08,
    muzzleOffset: new Vector3(0, 1.15, 0.85),
    baseHoverY: 0,
    baseScale: 1.18,
    label: '祖安怒兽·沃里克',
  };
}

/**
 * 10. KASSADIN (虚空行者·卡萨丁)
 * Levitating Void-armored walker hovering over swirling rift mist, wearing his iconic
 * glowing cyan-violet respirator mask & horned Void cowl, projecting a crackling plasma Nether Blade!
 */
export function buildKassadinRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`kassBody_${uid}`, scene);

  const voidIndigo = ctx.pbr('kaArmor', '#281c4a', { metallic: 0.72, roughness: 0.3, textureKind: 'armor' });
  const voidBronze = ctx.pbr('kaGold', '#b88f46', { metallic: 0.86, roughness: 0.26 });
  const voidRobe = ctx.pbr('kaRobe', '#4e2288', { metallic: 0.12, roughness: 0.56, textureKind: 'cloth' });
  const cyanOptic = ctx.glow('kaCyan', '#52f0ff');
  const plasmaBlade = ctx.glow('kaPlasma', '#df4fff', 0.94);
  const bladeCore = ctx.glow('kaCore', '#ffffff');

  const torsoNode = new TransformNode(`kaTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.84, 0);

  buildSculptedTorso(ctx, torsoNode, 'heroicMale', voidIndigo, voidBronze, cyanOptic);

  // Tattered royal-purple levitating Void robe skirt & swirling rift ring underneath!
  const robe = ctx.add(MeshBuilder.CreateCylinder(`kaSkirt_${uid}`, { diameterTop: 0.44, diameterBottom: 0.82, height: 0.88, tessellation: 10 }, scene), torsoNode, voidRobe);
  robe.position.set(0, -0.38, 0);

  const orbitNode = new TransformNode(`kaMist_${uid}`, scene);
  orbitNode.parent = bodyGroup;
  orbitNode.position.set(0, 0.16, 0);
  ctx.add(MeshBuilder.CreateTorus(`kaMistR_${uid}`, { diameter: 1.15, thickness: 0.08, tessellation: 20 }, scene), orbitNode, plasmaBlade);

  const capeNode = buildFlowingCape(ctx, torsoNode, {
    attachPos: new Vector3(0, 0.76, -0.22),
    topWidth: 0.54,
    bottomWidth: 0.84,
    length: 1.12,
    mainMat: voidRobe,
    trimMat: voidBronze,
  });

  // Iconic Horned Void Cowl + Glowing Cyan Breather Respirator Mask!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#281c4a',
    eyeHex: '#52f0ff',
    browHex: '#281c4a',
    maskCovered: true,
    scale: 1.0,
  });
  headNode.position.set(0, 0.88, 0.02);

  // Armored Void helmet dome + tall sweeping horned crest
  ctx.add(MeshBuilder.CreateSphere(`kaHelm_${uid}`, { diameterX: 0.46, diameterY: 0.46, diameterZ: 0.48, segments: 12 }, scene), headNode, voidIndigo).position.set(0, 0.24, 0);
  // Respirator vent tubes & glowing cyan mask core
  const maskBox = ctx.add(MeshBuilder.CreateCylinder(`kaMask_${uid}`, { diameterTop: 0.24, diameterBottom: 0.16, height: 0.22, tessellation: 6 }, scene), headNode, voidBronze);
  maskBox.position.set(0, 0.12, 0.22);
  maskBox.rotation.x = 0.25;
  ctx.add(MeshBuilder.CreateBox(`kaVent_${uid}`, { width: 0.14, height: 0.09, depth: 0.08 }, scene), headNode, cyanOptic).position.set(0, 0.12, 0.31);
  for (const s of [-1, 1]) {
    const eye = ctx.add(MeshBuilder.CreateBox(`kaEye_${s}_${uid}`, { width: 0.12, height: 0.045, depth: 0.05 }, scene), headNode, cyanOptic);
    eye.position.set(s * 0.11, 0.27, 0.22);
    eye.rotation.z = -s * 0.24;
    buildTaperedCurve(
      ctx,
      headNode,
      `kaHorn_${s}`,
      [new Vector3(s * 0.18, 0.36, 0.04), new Vector3(s * 0.32, 0.56, -0.06), new Vector3(s * 0.22, 0.78, -0.14)],
      0.06,
      0.015,
      voidBronze,
      8,
    );
  }

  // Armored Void arms + CRACKLING MAGENTA PLASMA NETHER BLADE projecting from right gauntlet!
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.44, 0.66, 0),
    upperLen: 0.36,
    foreLen: 0.34,
    thickness: 0.18,
    upperMat: voidIndigo,
    foreMat: voidBronze,
    handMat: voidIndigo,
    pauldronMat: voidIndigo,
    pauldronTrimMat: voidBronze,
    pauldronScale: 1.24,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.44, 0.66, 0),
    upperLen: 0.36,
    foreLen: 0.34,
    thickness: 0.18,
    upperMat: voidIndigo,
    foreMat: voidBronze,
    handMat: voidIndigo,
    pauldronMat: voidIndigo,
    pauldronTrimMat: voidBronze,
    pauldronScale: 1.24,
  });
  right.shoulder.rotation.set(-0.62, -0.1, 0.22);
  left.shoulder.rotation.set(-0.26, 0, -0.2);

  // Iconic glowing psychic Nether Blade mounted along right wrist!
  const nBlade = new TransformNode(`kaBlade_${uid}`, scene);
  nBlade.parent = right.handSocket;
  nBlade.rotation.set(Math.PI * 0.52, 0, 0);
  ctx.add(MeshBuilder.CreateCylinder(`kaBO_${uid}`, { diameterTop: 0.02, diameterBottom: 0.28, height: 1.38, tessellation: 4 }, scene), nBlade, plasmaBlade).position.y = 0.64;
  ctx.add(MeshBuilder.CreateCylinder(`kaBI_${uid}`, { diameterTop: 0.01, diameterBottom: 0.11, height: 1.24, tessellation: 4 }, scene), nBlade, bladeCore).position.y = 0.62;

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.14, 0.84, 0),
    thighLen: 0.36,
    shinLen: 0.36,
    thickness: 0.15,
    thighMat: voidIndigo,
    bootMat: voidBronze,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.14, 0.84, 0),
    thighLen: 0.36,
    shinLen: 0.36,
    thickness: 0.15,
    thighMat: voidIndigo,
    bootMat: voidBronze,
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
    orbitNode,
    motionStyle: 'levitating',
    headHeight: 2.34,
    muzzleOffset: new Vector3(0, 1.45, 0.88),
    baseHoverY: 0.28,
    baseScale: 1.16,
    label: '虚空行者·卡萨丁',
  };
}

/**
 * 11. ILLAOI (海兽祭司·俄洛伊)
 * Tall, muscular bronze-skinned Kraken priestess wearing gilded-brass & sea-jade ocean armor,
 * cradling a massive golden spherical Kraken Sun-Idol while 3 luminous sea-jade spirit tentacles writhe behind her!
 */
export function buildIllaoiRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`illaoiBody_${uid}`, scene);

  const bronzeSkin = ctx.pbr('iSkin', '#b87654', { metallic: 0.04, roughness: 0.56 });
  const seaJade = ctx.pbr('iJade', '#1c7d72', { metallic: 0.32, roughness: 0.42, textureKind: 'cloth' });
  const idolGold = ctx.pbr('iGold', '#e6b43e', { metallic: 0.88, roughness: 0.22, emissiveHex: '#ffb830', emissiveScale: 0.14 });
  const darkHair = ctx.pbr('iHair', '#221715', { metallic: 0.06, roughness: 0.55 });
  const spiritTent = ctx.glow('iTent', '#32ffbe', 0.84);
  const idolCore = ctx.glow('iCore', '#6bffdc');

  const torsoNode = new TransformNode(`iTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.8, 0);

  buildSculptedTorso(ctx, torsoNode, 'muscularBrawler', seaJade, idolGold, idolGold);

  // Layered gilded ocean priestess collar & hanging sea-jade wrap skirt
  const collar = ctx.add(MeshBuilder.CreateTorus(`iCollar_${uid}`, { diameter: 0.62, thickness: 0.11, tessellation: 16 }, scene), torsoNode, idolGold);
  collar.position.set(0, 0.72, 0.02);
  collar.scaling.set(1.12, 0.7, 0.92);
  const skirt = ctx.add(MeshBuilder.CreateCylinder(`iSkirt_${uid}`, { diameterTop: 0.5, diameterBottom: 0.72, height: 0.56, tessellation: 12 }, scene), torsoNode, seaJade);
  skirt.position.set(0, -0.18, 0);

  // Confident sculpted head + braided ocean priestess locks with golden hair-cuffs!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#b87654',
    eyeHex: '#52ffca',
    browHex: '#221715',
    fierceBrows: true,
    scale: 1.0,
  });
  headNode.position.set(0, 0.88, 0.02);

  ctx.add(MeshBuilder.CreateSphere(`iHairC_${uid}`, { diameterX: 0.48, diameterY: 0.38, diameterZ: 0.48, segments: 12 }, scene), headNode, darkHair).position.set(0, 0.32, -0.04);
  for (let b = -1; b <= 1; b++) {
    buildTaperedCurve(
      ctx,
      headNode,
      `illaoiBraid_${b}`,
      [new Vector3(b * 0.14, 0.24, -0.18), new Vector3(b * 0.2, 0.02, -0.28), new Vector3(b * 0.18, -0.28, -0.24)],
      0.075,
      0.04,
      darkHair,
      8,
    );
  }

  // 3 ANIMATED LUMINOUS SEA-JADE SPIRIT TENTACLES writhing organically behind Illaoi!
  const tentacles: TransformNode[] = [];
  const tentConfigs = [
    { pos: new Vector3(-0.46, 0.52, -0.26), dir: -1, h: 1.25 },
    { pos: new Vector3(0.46, 0.52, -0.26), dir: 1, h: 1.25 },
    { pos: new Vector3(0.0, 0.68, -0.34), dir: 0, h: 1.38 },
  ];
  tentConfigs.forEach((tc, idx) => {
    const tNode = new TransformNode(`iTent_${idx}_${uid}`, scene);
    tNode.parent = torsoNode;
    tNode.position.copyFrom(tc.pos);
    buildTaperedCurve(
      ctx,
      tNode,
      `illaoiTent_${idx}`,
      [
        new Vector3(0, 0, 0),
        new Vector3(tc.dir * 0.38, tc.h * 0.36, -0.24),
        new Vector3(tc.dir * 0.62, tc.h * 0.72, -0.04),
        new Vector3(tc.dir * 0.36, tc.h, 0.24),
      ],
      0.13,
      0.025,
      spiritTent,
      10,
    );
    tentacles.push(tNode);
  });

  // Strong athletic arms + MASSIVE GOLDEN SPHERICAL KRAKEN SUN-IDOL!
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.48, 0.68, 0),
    upperLen: 0.38,
    foreLen: 0.36,
    thickness: 0.21,
    upperMat: bronzeSkin,
    foreMat: idolGold,
    handMat: bronzeSkin,
    pauldronMat: idolGold,
    pauldronScale: 1.05,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.48, 0.68, 0),
    upperLen: 0.38,
    foreLen: 0.36,
    thickness: 0.21,
    upperMat: bronzeSkin,
    foreMat: idolGold,
    handMat: bronzeSkin,
    pauldronMat: idolGold,
    pauldronScale: 1.05,
  });
  right.shoulder.rotation.set(-0.62, -0.2, 0.22);
  left.shoulder.rotation.set(-0.32, 0.22, -0.22);

  // Iconic heavy spherical gilded Kraken Idol with glowing emerald core!
  const idol = new TransformNode(`iIdol_${uid}`, scene);
  idol.parent = right.handSocket;
  idol.position.set(0.06, 0.04, 0.16);
  ctx.add(MeshBuilder.CreateSphere(`iIdolB_${uid}`, { diameter: 0.56, segments: 12 }, scene), idol, idolGold);
  ctx.add(MeshBuilder.CreateTorus(`iIdolR1_${uid}`, { diameter: 0.62, thickness: 0.065, tessellation: 14 }, scene), idol, idolCore);
  ctx.add(MeshBuilder.CreateTorus(`iIdolR2_${uid}`, { diameter: 0.62, thickness: 0.065, tessellation: 14 }, scene), idol, idolGold).rotation.x = Math.PI * 0.5;

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.19, 0.8, 0),
    thighLen: 0.39,
    shinLen: 0.41,
    thickness: 0.21,
    thighMat: bronzeSkin,
    bootMat: seaJade,
    trimMat: idolGold,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.19, 0.8, 0),
    thighLen: 0.39,
    shinLen: 0.41,
    thickness: 0.21,
    thighMat: bronzeSkin,
    bootMat: seaJade,
    trimMat: idolGold,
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
    tentacles,
    motionStyle: 'paladin',
    headHeight: 2.18,
    muzzleOffset: new Vector3(0, 1.25, 0.78),
    baseHoverY: 0,
    baseScale: 1.18,
    label: '海兽祭司·俄洛伊',
  };
}

/**
 * 12. IRELIA (刀锋舞者·艾瑞莉娅)
 * Graceful Ionian blade dancer in crimson-ivory martial silk with ornate golden Ionian crest,
 * cascading jet-black hair & 6 LEVITATING PSYCHIC GOLDEN-CRIMSON BLADES orbiting behind her!
 */
export function buildIreliaRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`ireliaBody_${uid}`, scene);

  const crimsonSilk = ctx.pbr('irCrim', '#b82452', { metallic: 0.2, roughness: 0.45, textureKind: 'cloth' });
  const ivorySilk = ctx.pbr('irIvory', '#ece6f2', { metallic: 0.24, roughness: 0.42, textureKind: 'armor' });
  const ioniaGold = ctx.pbr('irGold', '#f5cb52', { metallic: 0.9, roughness: 0.18, emissiveHex: '#ffb838', emissiveScale: 0.16 });
  const jetHair = ctx.pbr('irHair', '#1c1824', { metallic: 0.12, roughness: 0.44 });
  const bladeGlow = ctx.glow('irGlow', '#ff64c8');

  const torsoNode = new TransformNode(`irTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.82, 0);

  buildSculptedTorso(ctx, torsoNode, 'athleticFemale', crimsonSilk, ioniaGold, ioniaGold);

  // Ornate Ionian gilded chest armor & flowing waist ribbon sashes
  const breastPlate = ctx.add(MeshBuilder.CreateBox(`irBP_${uid}`, { width: 0.4, height: 0.28, depth: 0.26 }, scene), torsoNode, ivorySilk);
  breastPlate.position.set(0, 0.56, 0.04);

  const capeNode = buildFlowingCape(ctx, torsoNode, {
    attachPos: new Vector3(0, 0.22, -0.18),
    topWidth: 0.36,
    bottomWidth: 0.56,
    length: 0.82,
    mainMat: crimsonSilk,
    trimMat: ioniaGold,
  });

  // ICONIC 6 LEVITATING PSYCHIC IONIAN BLADES ARRANGED IN AN ORBITING LOTUS HALO!
  const orbitNode = new TransformNode(`irBlades_${uid}`, scene);
  orbitNode.parent = torsoNode;
  orbitNode.position.set(0, 0.54, -0.34);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const bHolder = new TransformNode(`irBH_${i}_${uid}`, scene);
    bHolder.parent = orbitNode;
    bHolder.position.set(Math.cos(ang) * 0.78, Math.sin(ang) * 0.52, -0.08);
    bHolder.rotation.z = ang - Math.PI * 0.5;
    bHolder.rotation.x = 0.24;

    ctx.add(MeshBuilder.CreateCylinder(`irBl_${i}_${uid}`, { diameterTop: 0.015, diameterBottom: 0.14, height: 0.72, tessellation: 4 }, scene), bHolder, ioniaGold).scaling.set(1, 1, 0.3);
    ctx.add(MeshBuilder.CreateCylinder(`irBlG_${i}_${uid}`, { diameterTop: 0.01, diameterBottom: 0.06, height: 0.58, tessellation: 4 }, scene), bHolder, bladeGlow).position.z = 0.025;
  }

  // Graceful head + Golden Ionian Crescent Tiara + Flowing Jet-Black Hair
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#f6d2be',
    eyeHex: '#ff6ec8',
    browHex: '#1c1824',
    fierceBrows: true,
    scale: 0.96,
  });
  headNode.position.set(0, 0.82, 0.02);

  ctx.add(MeshBuilder.CreateSphere(`irHairD_${uid}`, { diameterX: 0.45, diameterY: 0.38, diameterZ: 0.46, segments: 12 }, scene), headNode, jetHair).position.set(0, 0.3, -0.05);
  buildFlowingCape(ctx, headNode, {
    attachPos: new Vector3(0, 0.2, -0.18),
    topWidth: 0.38,
    bottomWidth: 0.52,
    length: 0.76,
    mainMat: jetHair,
  });
  // Ornate golden Ionian crescent crown!
  buildTaperedCurve(
    ctx,
    headNode,
    'ireliaTiara',
    [new Vector3(-0.26, 0.44, 0.1), new Vector3(-0.14, 0.54, 0.18), new Vector3(0, 0.46, 0.22), new Vector3(0.14, 0.54, 0.18), new Vector3(0.26, 0.44, 0.1)],
    0.032,
    0.032,
    ioniaGold,
    8,
  );

  // Expressive dancer arms
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.34, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.13,
    upperMat: ivorySilk,
    foreMat: crimsonSilk,
    handMat: ioniaGold,
    pauldronMat: ioniaGold,
    pauldronScale: 0.68,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.34, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.13,
    upperMat: ivorySilk,
    foreMat: crimsonSilk,
    handMat: ioniaGold,
    pauldronMat: ioniaGold,
    pauldronScale: 0.68,
  });
  left.shoulder.rotation.set(-0.38, 0.25, -0.35);
  right.shoulder.rotation.set(-0.68, -0.22, 0.32);

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.13, 0.82, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.14,
    thighMat: ivorySilk,
    bootMat: crimsonSilk,
    trimMat: ioniaGold,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.13, 0.82, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.14,
    thighMat: ivorySilk,
    bootMat: crimsonSilk,
    trimMat: ioniaGold,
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
    orbitNode,
    motionStyle: 'agile',
    headHeight: 2.12,
    muzzleOffset: new Vector3(0, 1.35, 0.72),
    baseHoverY: 0,
    baseScale: 1.14,
    label: '刀锋舞者·艾瑞莉娅',
  };
}

/**
 * 13. SAMIRA (沙漠玫瑰·莎弥拉)
 * Swashbuckling Noxian desert mercenary in crimson-and-black high-collared leather jacket,
 * iconic black eye-patch, wavy dark ponytail, ornate brass flintlock pistol & curved crimson greatsword!
 */
export function buildSamiraRig(ctx: SculptContext): BespokeChampionRig {
  const { scene, uid } = ctx;
  const bodyGroup = new TransformNode(`samiraBody_${uid}`, scene);

  const leatherBlack = ctx.pbr('saBlack', '#232028', { metallic: 0.25, roughness: 0.48, textureKind: 'cloth' });
  const crimsonCloth = ctx.pbr('saCrim', '#b52236', { metallic: 0.16, roughness: 0.48, textureKind: 'cloth' });
  const desertGold = ctx.pbr('saGold', '#e8b648', { metallic: 0.88, roughness: 0.22 });
  const bladeSteel = ctx.pbr('saSteel', '#d8dee8', { metallic: 0.88, roughness: 0.18, textureKind: 'armor' });
  const skinMat = ctx.pbr('saSkin', '#d49672', { metallic: 0.04, roughness: 0.56 });
  const darkHair = ctx.pbr('saHair', '#221719', { metallic: 0.08, roughness: 0.46 });
  const roseGlow = ctx.glow('saGlow', '#ff4866');

  const torsoNode = new TransformNode(`saTorso_${uid}`, scene);
  torsoNode.parent = bodyGroup;
  torsoNode.position.set(0, 0.82, 0);

  buildSculptedTorso(ctx, torsoNode, 'athleticFemale', leatherBlack, crimsonCloth, desertGold);

  // High crimson desert collar + asymmetrical side coat tail
  const collar = ctx.add(MeshBuilder.CreateCylinder(`saCol_${uid}`, { diameterTop: 0.44, diameterBottom: 0.34, height: 0.2, tessellation: 12 }, scene), torsoNode, crimsonCloth);
  collar.position.set(0, 0.76, -0.04);

  const capeNode = buildFlowingCape(ctx, torsoNode, {
    attachPos: new Vector3(-0.08, 0.24, -0.18),
    topWidth: 0.38,
    bottomWidth: 0.62,
    length: 0.78,
    mainMat: crimsonCloth,
    trimMat: desertGold,
  });

  // Confident head with ICONIC BLACK EYE-PATCH + wavy dark ponytail!
  const headNode = buildSculptedHead(ctx, torsoNode, {
    skinHex: '#d49672',
    eyeHex: '#ffba42',
    browHex: '#221719',
    eyePatchLeft: true,
    fierceBrows: true,
    scale: 0.96,
  });
  headNode.position.set(0, 0.82, 0.02);

  ctx.add(MeshBuilder.CreateSphere(`saHairC_${uid}`, { diameterX: 0.46, diameterY: 0.38, diameterZ: 0.46, segments: 12 }, scene), headNode, darkHair).position.set(0, 0.3, -0.05);
  buildTaperedCurve(
    ctx,
    headNode,
    'samiraTail',
    [new Vector3(0, 0.34, -0.2), new Vector3(0.06, 0.16, -0.38), new Vector3(-0.04, -0.14, -0.42)],
    0.1,
    0.04,
    darkHair,
    10,
  );

  // Dual-wielding gunslinger arms: Left = Ornate Brass Flintlock Pistol, Right = Crimson Rose Greatsword!
  const left = buildArticulatedArm(ctx, torsoNode, -1, {
    shoulderPos: new Vector3(-0.34, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.14,
    upperMat: crimsonCloth,
    foreMat: leatherBlack,
    handMat: skinMat,
    pauldronMat: desertGold,
    pauldronScale: 0.78,
  });
  const right = buildArticulatedArm(ctx, torsoNode, 1, {
    shoulderPos: new Vector3(0.34, 0.64, 0),
    upperLen: 0.34,
    foreLen: 0.32,
    thickness: 0.14,
    upperMat: crimsonCloth,
    foreMat: leatherBlack,
    handMat: skinMat,
    pauldronMat: desertGold,
    pauldronScale: 0.78,
  });
  left.shoulder.rotation.set(-0.92, 0.12, -0.14);
  right.shoulder.rotation.set(-0.46, -0.18, 0.24);

  // Left hand: Ornate Brass & Crimson Desert Flintlock Pistol!
  const pistol = new TransformNode(`saPistol_${uid}`, scene);
  pistol.parent = left.handSocket;
  pistol.rotation.set(Math.PI * 0.46, 0, 0);
  ctx.add(MeshBuilder.CreateBox(`saPGrip_${uid}`, { width: 0.08, height: 0.22, depth: 0.1 }, scene), pistol, crimsonCloth).position.y = -0.04;
  ctx.add(MeshBuilder.CreateCylinder(`saPBar_${uid}`, { diameter: 0.095, height: 0.56, tessellation: 10 }, scene), pistol, desertGold).position.set(0, 0.24, 0.06);
  ctx.add(MeshBuilder.CreateSphere(`saPMuz_${uid}`, { diameter: 0.09 }, scene), pistol, roseGlow).position.set(0, 0.54, 0.06);

  // Right hand: Iconic Noxian Crimson-Rose Greatsword angled dynamically outward!
  const sword = buildHeroicSword(ctx, right.handSocket, {
    bladeLength: 1.32,
    bladeWidth: 0.22,
    bladeMat: bladeSteel,
    hiltMat: desertGold,
    coreMat: roseGlow,
  });
  sword.rotation.set(Math.PI * 0.36, 0.24, -0.34);

  const leftLeg = buildArticulatedLeg(ctx, bodyGroup, -1, {
    hipPos: new Vector3(-0.14, 0.82, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.15,
    thighMat: leatherBlack,
    bootMat: crimsonCloth,
    trimMat: desertGold,
  });
  const rightLeg = buildArticulatedLeg(ctx, bodyGroup, 1, {
    hipPos: new Vector3(0.14, 0.82, 0),
    thighLen: 0.4,
    shinLen: 0.42,
    thickness: 0.15,
    thighMat: leatherBlack,
    bootMat: crimsonCloth,
    trimMat: desertGold,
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
    headHeight: 2.12,
    muzzleOffset: new Vector3(-0.22, 1.32, 0.88),
    baseHoverY: 0,
    baseScale: 1.14,
    label: '沙漠玫瑰·莎弥拉',
  };
}
