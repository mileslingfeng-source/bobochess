import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { createRuneRingTexture } from './proceduralTextures';
import type { LoadedCharacterView } from './CharacterView';
import type { HeroRole, ModelKey, Team, UnitAnimState } from './types';

export type PvEMonsterKind =
  | 'pve_minion_melee'
  | 'pve_minion_ranged'
  | 'pve_krug'
  | 'pve_wolf'
  | 'pve_raptor'
  | 'pve_dragon'
  | 'pve_baron';

const PVE_MODEL_KEYS = new Set<string>([
  'pve_minion_melee',
  'pve_minion_ranged',
  'pve_krug',
  'pve_wolf',
  'pve_raptor',
  'pve_dragon',
  'pve_baron',
]);

export function isPvEMonsterModelKey(key: ModelKey): key is PvEMonsterKind {
  return PVE_MODEL_KEYS.has(key);
}

interface MonsterRig {
  bodyGroup: TransformNode;
  headNode?: TransformNode;
  leftLimb?: TransformNode;
  rightLimb?: TransformNode;
  wingLeft?: TransformNode;
  wingRight?: TransformNode;
  tailNode?: TransformNode;
  floatProp?: TransformNode;
  headHeight: number;
  muzzleOffset: Vector3;
  baseHoverY: number;
  label: string;
}

function makePbr(
  scene: Scene,
  name: string,
  albedo: [number, number, number],
  emissive: [number, number, number] = [0, 0, 0],
  metallic = 0.15,
  roughness = 0.72,
): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = new Color3(albedo[0], albedo[1], albedo[2]);
  m.emissiveColor = new Color3(emissive[0], emissive[1], emissive[2]);
  m.metallic = metallic;
  m.roughness = roughness;
  return m;
}

function makeGlow(scene: Scene, name: string, color: [number, number, number]): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.emissiveColor = new Color3(color[0], color[1], color[2]);
  m.diffuseColor = new Color3(color[0], color[1], color[2]);
  m.disableLighting = true;
  return m;
}

function buildKrug(scene: Scene, uid: string, parent: TransformNode, mats: (PBRMaterial | StandardMaterial)[], meshes: Mesh[]): MonsterRig {
  // Sculpted Volcanic Obsidian & Magma-Core Ancient Stone Krug Boss (Zero crude triangle pyramids!)
  const rockDark = makePbr(scene, `krugRockD_${uid}`, [0.22, 0.21, 0.24], [0.02, 0.015, 0.02], 0.14, 0.88);
  const rockArmor = makePbr(scene, `krugRockL_${uid}`, [0.38, 0.35, 0.33], [0.03, 0.025, 0.02], 0.18, 0.82);
  const moss = makePbr(scene, `krugMoss_${uid}`, [0.16, 0.44, 0.26], [0.02, 0.08, 0.03], 0.06, 0.84);
  const coreGlow = makeGlow(scene, `krugCore_${uid}`, [1.0, 0.48, 0.08]);
  const crystalGlow = makeGlow(scene, `krugCrys_${uid}`, [1.0, 0.78, 0.22]);
  mats.push(rockDark, rockArmor, moss, coreGlow, crystalGlow);

  const bodyGroup = new TransformNode(`krugBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // 1. Sculpted rounded armored torso & molten magma chest core
  const torso = MeshBuilder.CreateSphere(`krugTorso_${uid}`, { diameterX: 1.28, diameterY: 1.02, diameterZ: 1.18, segments: 12 }, scene);
  torso.position.set(0, 0.84, -0.02);
  torso.material = rockDark;
  torso.parent = bodyGroup;
  meshes.push(torso);

  const magmaChest = MeshBuilder.CreateSphere(`krugMagma_${uid}`, { diameterX: 0.78, diameterY: 0.62, diameterZ: 0.82, segments: 10 }, scene);
  magmaChest.position.set(0, 0.78, 0.22);
  magmaChest.material = coreGlow;
  magmaChest.parent = bodyGroup;
  meshes.push(magmaChest);

  // 2. Layered arched dorsal carapace plates + glowing volcanic crystal spine
  const shellDome = MeshBuilder.CreateSphere(`krugDome_${uid}`, { diameterX: 1.38, diameterY: 0.72, diameterZ: 1.32, segments: 12 }, scene);
  shellDome.position.set(0, 1.16, -0.14);
  shellDome.rotation.x = -0.16;
  shellDome.material = rockArmor;
  shellDome.parent = bodyGroup;
  meshes.push(shellDome);

  const mossCap = MeshBuilder.CreateSphere(`krugMossCap_${uid}`, { diameterX: 0.96, diameterY: 0.34, diameterZ: 0.88, segments: 10 }, scene);
  mossCap.position.set(0, 1.42, -0.18);
  mossCap.material = moss;
  mossCap.parent = bodyGroup;
  meshes.push(mossCap);

  // Dorsal glowing amber crystals along spine
  const spineCoords: Array<[number, number, number, number]> = [
    [0, 1.62, -0.08, 0.34],
    [-0.36, 1.46, -0.22, 0.24],
    [0.36, 1.46, -0.22, 0.24],
    [0, 1.48, -0.46, 0.28],
  ];
  spineCoords.forEach(([x, y, z, h], idx) => {
    const cr = MeshBuilder.CreateCylinder(`krugSp_${idx}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.16, height: h, tessellation: 6 }, scene);
    cr.position.set(x, y, z);
    cr.rotation.set(-0.22, idx * 0.5, x * 0.5);
    cr.material = crystalGlow;
    cr.parent = bodyGroup;
    meshes.push(cr);
  });

  // 3. Armored Horned Golem Head with glowing molten visor eyes & tusked jaw
  const headNode = new TransformNode(`krugHead_${uid}`, scene);
  headNode.position.set(0, 0.92, 0.62);
  headNode.parent = bodyGroup;

  const skull = MeshBuilder.CreateSphere(`krugSkull_${uid}`, { diameterX: 0.68, diameterY: 0.52, diameterZ: 0.56, segments: 10 }, scene);
  skull.position.set(0, 0.08, 0.02);
  skull.material = rockArmor;
  skull.parent = headNode;
  meshes.push(skull);

  const jaw = MeshBuilder.CreateBox(`krugJaw_${uid}`, { width: 0.56, height: 0.18, depth: 0.38 }, scene);
  jaw.position.set(0, -0.14, 0.08);
  jaw.material = rockDark;
  jaw.parent = headNode;
  meshes.push(jaw);

  for (const side of [-1, 1]) {
    const eye = MeshBuilder.CreateBox(`krugEye_${side}_${uid}`, { width: 0.14, height: 0.06, depth: 0.06 }, scene);
    eye.position.set(side * 0.16, 0.08, 0.27);
    eye.rotation.z = side * -0.24;
    eye.material = crystalGlow;
    eye.parent = headNode;
    meshes.push(eye);

    const horn = MeshBuilder.CreateCylinder(`krugHorn_${side}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.12, height: 0.42, tessellation: 7 }, scene);
    horn.position.set(side * 0.34, 0.28, 0.04);
    horn.rotation.set(0.35, 0, side * -0.58);
    horn.material = rockDark;
    horn.parent = headNode;
    meshes.push(horn);
  }

  // 4. Massive Articulated Boulder Arms & Molten-Knuckle Crushing Fists
  const leftLimb = new TransformNode(`krugArmL_${uid}`, scene);
  leftLimb.position.set(-0.84, 0.88, 0.12);
  leftLimb.parent = bodyGroup;
  const rightLimb = new TransformNode(`krugArmR_${uid}`, scene);
  rightLimb.position.set(0.84, 0.88, 0.12);
  rightLimb.parent = bodyGroup;

  for (const [side, arm] of [[-1, leftLimb], [1, rightLimb]] as const) {
    const pauldron = MeshBuilder.CreateSphere(`krugSh_${side}_${uid}`, { diameterX: 0.56, diameterY: 0.48, diameterZ: 0.52, segments: 10 }, scene);
    pauldron.material = rockArmor;
    pauldron.parent = arm;
    meshes.push(pauldron);

    const forearm = MeshBuilder.CreateCylinder(`krugFore_${side}_${uid}`, { diameterTop: 0.28, diameterBottom: 0.42, height: 0.52, tessellation: 8 }, scene);
    forearm.position.set(side * 0.1, -0.34, 0.14);
    forearm.rotation.x = -0.38;
    forearm.material = rockDark;
    forearm.parent = arm;
    meshes.push(forearm);

    const fist = MeshBuilder.CreateSphere(`krugFist_${side}_${uid}`, { diameterX: 0.52, diameterY: 0.44, diameterZ: 0.54, segments: 10 }, scene);
    fist.position.set(side * 0.14, -0.56, 0.28);
    fist.material = rockArmor;
    fist.parent = arm;
    meshes.push(fist);

    const knuckleGlow = MeshBuilder.CreateBox(`krugKn_${side}_${uid}`, { width: 0.28, height: 0.09, depth: 0.12 }, scene);
    knuckleGlow.position.set(side * 0.14, -0.54, 0.52);
    knuckleGlow.material = coreGlow;
    knuckleGlow.parent = arm;
    meshes.push(knuckleGlow);
  }

  // 5. Heavy Armored Stone Pillar Legs
  for (const side of [-1, 1]) {
    const leg = MeshBuilder.CreateCylinder(`krugLeg_${side}_${uid}`, { diameterTop: 0.36, diameterBottom: 0.46, height: 0.48, tessellation: 8 }, scene);
    leg.position.set(side * 0.42, 0.24, -0.04);
    leg.material = rockDark;
    leg.parent = bodyGroup;
    meshes.push(leg);
  }

  return {
    bodyGroup,
    headNode,
    leftLimb,
    rightLimb,
    headHeight: 1.55,
    muzzleOffset: new Vector3(0, 0.72, 0.8),
    baseHoverY: 0,
    label: '3D石甲虫生物模型',
  };
}

function buildShadowWolf(scene: Scene, uid: string, parent: TransformNode, mats: (PBRMaterial | StandardMaterial)[], meshes: Mesh[]): MonsterRig {
  // Quadrupedal Murk Wolf (暗影狼): Predatory spine, fanged snout, pointed ears, glowing cyan/violet eyes, dorsal spikes!
  const furDark = makePbr(scene, `wolfFurD_${uid}`, [0.16, 0.14, 0.26], [0.04, 0.02, 0.09], 0.12, 0.78);
  const furMane = makePbr(scene, `wolfMane_${uid}`, [0.28, 0.20, 0.46], [0.09, 0.04, 0.18], 0.18, 0.65);
  const eyeGlow = makeGlow(scene, `wolfEye_${uid}`, [0.35, 0.95, 1.0]);
  const fangMat = makeGlow(scene, `wolfFang_${uid}`, [0.95, 0.95, 1.0]);
  mats.push(furDark, furMane, eyeGlow, fangMat);

  const bodyGroup = new TransformNode(`wolfBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Quadruped elongated chest & hindquarters
  const chest = MeshBuilder.CreateSphere(`wolfChest_${uid}`, { diameterX: 0.66, diameterY: 0.56, diameterZ: 0.82, segments: 10 }, scene);
  chest.position.set(0, 0.68, 0.16);
  chest.material = furDark;
  chest.parent = bodyGroup;
  meshes.push(chest);

  const rump = MeshBuilder.CreateSphere(`wolfRump_${uid}`, { diameterX: 0.52, diameterY: 0.46, diameterZ: 0.68, segments: 10 }, scene);
  rump.position.set(0, 0.62, -0.34);
  rump.material = furDark;
  rump.parent = bodyGroup;
  meshes.push(rump);

  // Jagged shadow dorsal mane spikes
  for (let i = 0; i < 4; i++) {
    const spike = MeshBuilder.CreateCylinder(`wolfSpike_${i}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.22, height: 0.34 - i * 0.04, tessellation: 5 }, scene);
    spike.position.set(0, 0.98 - i * 0.04, 0.34 - i * 0.26);
    spike.rotation.x = -0.45;
    spike.material = furMane;
    spike.parent = bodyGroup;
    meshes.push(spike);
  }

  // Wolf Head with pointed ears & fanged muzzle
  const headNode = new TransformNode(`wolfHead_${uid}`, scene);
  headNode.position.set(0, 0.88, 0.58);
  headNode.parent = bodyGroup;

  const skull = MeshBuilder.CreateSphere(`wolfSkull_${uid}`, { diameterX: 0.48, diameterY: 0.42, diameterZ: 0.46, segments: 10 }, scene);
  skull.material = furMane;
  skull.parent = headNode;
  meshes.push(skull);

  const snout = MeshBuilder.CreateBox(`wolfSnout_${uid}`, { width: 0.24, height: 0.20, depth: 0.40 }, scene);
  snout.position.set(0, -0.06, 0.30);
  snout.material = furDark;
  snout.parent = headNode;
  meshes.push(snout);

  for (const side of [-1, 1]) {
    const ear = MeshBuilder.CreateCylinder(`wolfEar_${side}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.16, height: 0.30, tessellation: 4 }, scene);
    ear.position.set(side * 0.16, 0.26, -0.02);
    ear.rotation.z = side * -0.22;
    ear.rotation.x = 0.15;
    ear.material = furMane;
    ear.parent = headNode;
    meshes.push(ear);

    const eye = MeshBuilder.CreateBox(`wolfEyeM_${side}_${uid}`, { width: 0.10, height: 0.045, depth: 0.06 }, scene);
    eye.position.set(side * 0.13, 0.06, 0.20);
    eye.rotation.z = side * -0.32;
    eye.material = eyeGlow;
    eye.parent = headNode;
    meshes.push(eye);

    const fang = MeshBuilder.CreateCylinder(`wolfFangM_${side}_${uid}`, { diameterTop: 0.04, diameterBottom: 0.005, height: 0.11, tessellation: 4 }, scene);
    fang.position.set(side * 0.07, -0.18, 0.42);
    fang.material = fangMat;
    fang.parent = headNode;
    meshes.push(fang);
  }

  // 4 Quadruped Legs
  const leftLimb = new TransformNode(`wolfLegsF_${uid}`, scene);
  leftLimb.position.set(0, 0.50, 0.34);
  leftLimb.parent = bodyGroup;
  const rightLimb = new TransformNode(`wolfLegsB_${uid}`, scene);
  rightLimb.position.set(0, 0.48, -0.44);
  rightLimb.parent = bodyGroup;

  for (const side of [-1, 1]) {
    const fl = MeshBuilder.CreateCylinder(`wolfFL_${side}_${uid}`, { diameterTop: 0.16, diameterBottom: 0.11, height: 0.52, tessellation: 6 }, scene);
    fl.position.set(side * 0.24, -0.24, 0);
    fl.material = furDark;
    fl.parent = leftLimb;
    meshes.push(fl);

    const bl = MeshBuilder.CreateCylinder(`wolfBL_${side}_${uid}`, { diameterTop: 0.17, diameterBottom: 0.11, height: 0.50, tessellation: 6 }, scene);
    bl.position.set(side * 0.22, -0.22, 0);
    bl.material = furDark;
    bl.parent = rightLimb;
    meshes.push(bl);
  }

  // Bushy shadow tail
  const tailNode = new TransformNode(`wolfTail_${uid}`, scene);
  tailNode.position.set(0, 0.68, -0.66);
  tailNode.parent = bodyGroup;
  const tail = MeshBuilder.CreateCylinder(`wolfTailM_${uid}`, { diameterTop: 0.06, diameterBottom: 0.22, height: 0.65, tessellation: 6 }, scene);
  tail.rotation.x = -1.05;
  tail.position.set(0, 0.10, -0.26);
  tail.material = furMane;
  tail.parent = tailNode;
  meshes.push(tail);

  return {
    bodyGroup,
    headNode,
    leftLimb,
    rightLimb,
    tailNode,
    headHeight: 1.48,
    muzzleOffset: new Vector3(0, 0.85, 0.95),
    baseHoverY: 0,
    label: '3D暗影狼生物模型',
  };
}

function buildCrimsonRaptor(scene: Scene, uid: string, parent: TransformNode, mats: (PBRMaterial | StandardMaterial)[], meshes: Mesh[]): MonsterRig {
  // Prehistoric Feathered Crimson Raptor (绯红锋喙鸟): Hooked beak, crest plumes, swept wings, bipedal talons!
  const featherRed = makePbr(scene, `rapRed_${uid}`, [0.78, 0.18, 0.16], [0.16, 0.03, 0.02], 0.14, 0.62);
  const featherGold = makePbr(scene, `rapGold_${uid}`, [0.95, 0.68, 0.22], [0.18, 0.10, 0.02], 0.22, 0.52);
  const beakMat = makePbr(scene, `rapBeak_${uid}`, [0.95, 0.78, 0.26], [0.12, 0.08, 0.01], 0.35, 0.42);
  const eyeGlow = makeGlow(scene, `rapEye_${uid}`, [1.0, 0.92, 0.25]);
  mats.push(featherRed, featherGold, beakMat, eyeGlow);

  const bodyGroup = new TransformNode(`rapBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Forward-leaning avian torso
  const torso = MeshBuilder.CreateSphere(`rapTorso_${uid}`, { diameterX: 0.62, diameterY: 0.56, diameterZ: 0.86, segments: 10 }, scene);
  torso.position.set(0, 0.78, 0);
  torso.rotation.x = 0.28;
  torso.material = featherRed;
  torso.parent = bodyGroup;
  meshes.push(torso);

  // Avian neck + crested head + sharp hooked beak
  const headNode = new TransformNode(`rapHead_${uid}`, scene);
  headNode.position.set(0, 1.18, 0.38);
  headNode.parent = bodyGroup;

  const skull = MeshBuilder.CreateSphere(`rapSkull_${uid}`, { diameterX: 0.38, diameterY: 0.36, diameterZ: 0.44, segments: 10 }, scene);
  skull.material = featherRed;
  skull.parent = headNode;
  meshes.push(skull);

  const beak = MeshBuilder.CreateCylinder(`rapBeakM_${uid}`, { diameterTop: 0.01, diameterBottom: 0.18, height: 0.42, tessellation: 5 }, scene);
  beak.rotation.x = Math.PI * 0.52;
  beak.position.set(0, -0.04, 0.34);
  beak.material = beakMat;
  beak.parent = headNode;
  meshes.push(beak);

  // 3 swept head crest plumes
  for (let i = -1; i <= 1; i++) {
    const crest = MeshBuilder.CreateBox(`rapCrest_${i}_${uid}`, { width: 0.07, height: 0.34, depth: 0.16 }, scene);
    crest.position.set(i * 0.10, 0.24, -0.12);
    crest.rotation.set(-0.55, 0, i * -0.25);
    crest.material = featherGold;
    crest.parent = headNode;
    meshes.push(crest);
  }

  for (const side of [-1, 1]) {
    const eye = MeshBuilder.CreateSphere(`rapEyeM_${side}_${uid}`, { diameter: 0.09, segments: 6 }, scene);
    eye.position.set(side * 0.15, 0.05, 0.14);
    eye.material = eyeGlow;
    eye.parent = headNode;
    meshes.push(eye);
  }

  // Articulated feathered wings
  const wingLeft = new TransformNode(`rapWL_${uid}`, scene);
  wingLeft.position.set(-0.30, 0.88, 0.05);
  wingLeft.parent = bodyGroup;
  const wingRight = new TransformNode(`rapWR_${uid}`, scene);
  wingRight.position.set(0.30, 0.88, 0.05);
  wingRight.parent = bodyGroup;

  for (const [side, w] of [[-1, wingLeft], [1, wingRight]] as const) {
    const wingBlade = MeshBuilder.CreateBox(`rapWingB_${side}_${uid}`, { width: 0.62, height: 0.08, depth: 0.38 }, scene);
    wingBlade.position.set(side * 0.30, 0, -0.06);
    wingBlade.rotation.z = side * 0.35;
    wingBlade.material = featherRed;
    wingBlade.parent = w;
    meshes.push(wingBlade);

    const wingTip = MeshBuilder.CreateBox(`rapWingT_${side}_${uid}`, { width: 0.36, height: 0.06, depth: 0.26 }, scene);
    wingTip.position.set(side * 0.62, -0.10, -0.14);
    wingTip.rotation.z = side * 0.55;
    wingTip.material = featherGold;
    wingTip.parent = w;
    meshes.push(wingTip);
  }

  // Fanned tail feathers
  const tailNode = new TransformNode(`rapTail_${uid}`, scene);
  tailNode.position.set(0, 0.72, -0.44);
  tailNode.parent = bodyGroup;
  for (let i = -1; i <= 1; i++) {
    const tf = MeshBuilder.CreateBox(`rapTF_${i}_${uid}`, { width: 0.14, height: 0.05, depth: 0.58 }, scene);
    tf.position.set(i * 0.15, 0.06, -0.26);
    tf.rotation.set(0.25, i * 0.32, 0);
    tf.material = i === 0 ? featherGold : featherRed;
    tf.parent = tailNode;
    meshes.push(tf);
  }

  // Bipedal bird legs & talons
  const leftLimb = new TransformNode(`rapLegL_${uid}`, scene);
  leftLimb.position.set(-0.20, 0.48, 0.02);
  leftLimb.parent = bodyGroup;
  const rightLimb = new TransformNode(`rapLegR_${uid}`, scene);
  rightLimb.position.set(0.20, 0.48, 0.02);
  rightLimb.parent = bodyGroup;

  for (const [side, lg] of [[-1, leftLimb], [1, rightLimb]] as const) {
    const shin = MeshBuilder.CreateCylinder(`rapShin_${side}_${uid}`, { diameterTop: 0.10, diameterBottom: 0.07, height: 0.48, tessellation: 6 }, scene);
    shin.position.set(0, -0.22, 0);
    shin.material = beakMat;
    shin.parent = lg;
    meshes.push(shin);

    const claw = MeshBuilder.CreateBox(`rapClaw_${side}_${uid}`, { width: 0.18, height: 0.06, depth: 0.26 }, scene);
    claw.position.set(0, -0.45, 0.08);
    claw.material = beakMat;
    claw.parent = lg;
    meshes.push(claw);
  }

  return {
    bodyGroup,
    headNode,
    leftLimb,
    rightLimb,
    wingLeft,
    wingRight,
    tailNode,
    headHeight: 1.68,
    muzzleOffset: new Vector3(0, 1.12, 0.85),
    baseHoverY: 0,
    label: '3D锋喙鸟生物模型',
  };
}

function buildElderDragon(scene: Scene, uid: string, parent: TransformNode, mats: (PBRMaterial | StandardMaterial)[], meshes: Mesh[]): MonsterRig {
  // Towering Winged Elemental Elder Dragon (远古灭世巨龙): Horned draconic head, wide fiery wings, magma core, spiked tail!
  const scaleObsidian = makePbr(scene, `drgObs_${uid}`, [0.18, 0.12, 0.18], [0.06, 0.01, 0.02], 0.32, 0.52);
  const scaleCrimson = makePbr(scene, `drgCrim_${uid}`, [0.68, 0.14, 0.12], [0.22, 0.04, 0.01], 0.26, 0.48);
  const wingMembrane = makePbr(scene, `drgWing_${uid}`, [0.85, 0.28, 0.08], [0.45, 0.12, 0.02], 0.10, 0.65);
  const fireGlow = makeGlow(scene, `drgFire_${uid}`, [1.0, 0.62, 0.14]);
  mats.push(scaleObsidian, scaleCrimson, wingMembrane, fireGlow);

  const bodyGroup = new TransformNode(`drgBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Armored Dragon Torso + glowing magma belly
  const torso = MeshBuilder.CreateSphere(`drgTorso_${uid}`, { diameterX: 0.82, diameterY: 0.72, diameterZ: 1.15, segments: 12 }, scene);
  torso.position.set(0, 1.05, 0);
  torso.material = scaleObsidian;
  torso.parent = bodyGroup;
  meshes.push(torso);

  const chestCore = MeshBuilder.CreateSphere(`drgCore_${uid}`, { diameterX: 0.56, diameterY: 0.48, diameterZ: 0.78, segments: 8 }, scene);
  chestCore.position.set(0, 0.96, 0.24);
  chestCore.material = fireGlow;
  chestCore.parent = bodyGroup;
  meshes.push(chestCore);

  // Sinuous Dragon Neck & Horned Skull
  const neck = MeshBuilder.CreateCylinder(`drgNeck_${uid}`, { diameterTop: 0.30, diameterBottom: 0.44, height: 0.62, tessellation: 8 }, scene);
  neck.position.set(0, 1.48, 0.48);
  neck.rotation.x = 0.42;
  neck.material = scaleCrimson;
  neck.parent = bodyGroup;
  meshes.push(neck);

  const headNode = new TransformNode(`drgHead_${uid}`, scene);
  headNode.position.set(0, 1.78, 0.72);
  headNode.parent = bodyGroup;

  const skull = MeshBuilder.CreateBox(`drgSkull_${uid}`, { width: 0.46, height: 0.34, depth: 0.68 }, scene);
  skull.position.set(0, 0, 0.16);
  skull.material = scaleObsidian;
  skull.parent = headNode;
  meshes.push(skull);

  const jaw = MeshBuilder.CreateBox(`drgJaw_${uid}`, { width: 0.36, height: 0.12, depth: 0.56 }, scene);
  jaw.position.set(0, -0.20, 0.18);
  jaw.rotation.x = 0.18;
  jaw.material = fireGlow;
  jaw.parent = headNode;
  meshes.push(jaw);

  for (const side of [-1, 1]) {
    const horn = MeshBuilder.CreateCylinder(`drgHorn_${side}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.13, height: 0.58, tessellation: 6 }, scene);
    horn.position.set(side * 0.22, 0.24, -0.18);
    horn.rotation.set(-0.75, 0, side * -0.35);
    horn.material = scaleCrimson;
    horn.parent = headNode;
    meshes.push(horn);

    const eye = MeshBuilder.CreateBox(`drgEye_${side}_${uid}`, { width: 0.12, height: 0.06, depth: 0.08 }, scene);
    eye.position.set(side * 0.18, 0.05, 0.34);
    eye.material = fireGlow;
    eye.parent = headNode;
    meshes.push(eye);
  }

  // Massive sweeping bat-like dragon wings
  const wingLeft = new TransformNode(`drgWL_${uid}`, scene);
  wingLeft.position.set(-0.36, 1.25, 0.10);
  wingLeft.parent = bodyGroup;
  const wingRight = new TransformNode(`drgWR_${uid}`, scene);
  wingRight.position.set(0.36, 1.25, 0.10);
  wingRight.parent = bodyGroup;

  for (const [side, w] of [[-1, wingLeft], [1, wingRight]] as const) {
    const spar = MeshBuilder.CreateCylinder(`drgSpar_${side}_${uid}`, { diameter: 0.10, height: 1.35, tessellation: 6 }, scene);
    spar.rotation.z = side * 1.15;
    spar.position.set(side * 0.62, 0.24, -0.05);
    spar.material = scaleObsidian;
    spar.parent = w;
    meshes.push(spar);

    const web = MeshBuilder.CreateBox(`drgWeb_${side}_${uid}`, { width: 1.25, height: 0.04, depth: 0.85 }, scene);
    web.position.set(side * 0.68, 0.14, -0.26);
    web.rotation.set(0.16, side * -0.15, side * -0.25);
    web.material = wingMembrane;
    web.parent = w;
    meshes.push(web);
  }

  // Spiked Dragon Tail
  const tailNode = new TransformNode(`drgTail_${uid}`, scene);
  tailNode.position.set(0, 0.92, -0.58);
  tailNode.parent = bodyGroup;
  const tail = MeshBuilder.CreateCylinder(`drgTailM_${uid}`, { diameterTop: 0.05, diameterBottom: 0.32, height: 1.15, tessellation: 6 }, scene);
  tail.rotation.x = -1.25;
  tail.position.set(0, -0.05, -0.52);
  tail.material = scaleCrimson;
  tail.parent = tailNode;
  meshes.push(tail);

  return {
    bodyGroup,
    headNode,
    wingLeft,
    wingRight,
    tailNode,
    headHeight: 2.35,
    muzzleOffset: new Vector3(0, 1.72, 1.25),
    baseHoverY: 0.28,
    label: '3D远古巨龙生物模型',
  };
}

function buildBaronNashor(scene: Scene, uid: string, parent: TransformNode, mats: (PBRMaterial | StandardMaterial)[], meshes: Mesh[]): MonsterRig {
  // Sculpted Compact Void Baron Nashor (Resized to ~0.68x so it NEVER swallows the chessboard; rich layered armor plates & glowing ribs!)
  const carapace = makePbr(scene, `baronCar_${uid}`, [0.18, 0.09, 0.30], [0.06, 0.02, 0.12], 0.38, 0.42);
  const armorPlate = makePbr(scene, `baronArm_${uid}`, [0.34, 0.16, 0.52], [0.12, 0.04, 0.22], 0.48, 0.32);
  const darkChitin = makePbr(scene, `baronChit_${uid}`, [0.11, 0.06, 0.18], [0.02, 0.01, 0.05], 0.25, 0.65);
  const voidGlow = makeGlow(scene, `baronGlow_${uid}`, [0.92, 0.30, 1.0]);
  const acidGlow = makeGlow(scene, `baronAcid_${uid}`, [0.42, 0.96, 0.58]);
  mats.push(carapace, armorPlate, darkChitin, voidGlow, acidGlow);

  const bodyGroup = new TransformNode(`baronBody_${uid}`, scene);
  bodyGroup.parent = parent;
  bodyGroup.scaling.setAll(0.66);

  // 1. Sculpted coiled serpentine body with overlapping armored chitin rings + glowing energy ribs
  for (let i = 0; i < 5; i++) {
    const yPos = 0.22 + i * 0.31;
    const zOff = -0.14 + Math.sin(i * 0.72) * 0.14;
    const seg = MeshBuilder.CreateSphere(`baronSeg_${i}_${uid}`, {
      diameterX: 0.92 - i * 0.08,
      diameterY: 0.42,
      diameterZ: 0.86 - i * 0.07,
      segments: 12,
    }, scene);
    seg.position.set(0, yPos, zOff);
    seg.material = i % 2 === 0 ? carapace : darkChitin;
    seg.parent = bodyGroup;
    meshes.push(seg);

    // Armored dorsal carapace collar + glowing violet rib seam
    const collar = MeshBuilder.CreateTorus(`baronCol_${i}_${uid}`, {
      diameter: 0.86 - i * 0.08,
      thickness: 0.11,
      tessellation: 18,
    }, scene);
    collar.position.set(0, yPos + 0.08, zOff);
    collar.rotation.x = 0.18;
    collar.material = armorPlate;
    collar.parent = bodyGroup;
    meshes.push(collar);

    const spine = MeshBuilder.CreateCylinder(`baronSp_${i}_${uid}`, {
      diameterTop: 0.02,
      diameterBottom: 0.11,
      height: 0.36 - i * 0.03,
      tessellation: 6,
    }, scene);
    spine.position.set(0, yPos + 0.12, zOff - (0.42 - i * 0.04));
    spine.rotation.x = -0.75;
    spine.material = voidGlow;
    spine.parent = bodyGroup;
    meshes.push(spine);
  }

  // 2. Sculpted Horned Void Leviathan Head with glowing 6-eye cluster & acid maw
  const headNode = new TransformNode(`baronHead_${uid}`, scene);
  headNode.position.set(0, 1.74, 0.18);
  headNode.parent = bodyGroup;

  const skull = MeshBuilder.CreateSphere(`baronSkull_${uid}`, {
    diameterX: 0.82,
    diameterY: 0.64,
    diameterZ: 0.94,
    segments: 12,
  }, scene);
  skull.material = carapace;
  skull.parent = headNode;
  meshes.push(skull);

  const crest = MeshBuilder.CreateSphere(`baronCrest_${uid}`, {
    diameterX: 0.98,
    diameterY: 0.28,
    diameterZ: 0.68,
    segments: 10,
  }, scene);
  crest.position.set(0, 0.24, -0.14);
  crest.rotation.x = -0.28;
  crest.material = armorPlate;
  crest.parent = headNode;
  meshes.push(crest);

  const maw = MeshBuilder.CreateBox(`baronMaw_${uid}`, { width: 0.48, height: 0.16, depth: 0.38 }, scene);
  maw.position.set(0, -0.22, 0.28);
  maw.material = acidGlow;
  maw.parent = headNode;
  meshes.push(maw);

  // Iconic Baron multi-eye cluster (6 glowing eyes)
  const eyeCoords: Array<[number, number, number]> = [
    [-0.18, 0.10, 0.42], [0.18, 0.10, 0.42],
    [-0.28, -0.02, 0.32], [0.28, -0.02, 0.32],
    [-0.10, 0.22, 0.36], [0.10, 0.22, 0.36],
  ];
  eyeCoords.forEach(([ex, ey, ez], idx) => {
    const eye = MeshBuilder.CreateSphere(`baronEye_${idx}_${uid}`, { diameter: 0.10, segments: 8 }, scene);
    eye.position.set(ex, ey, ez);
    eye.material = voidGlow;
    eye.parent = headNode;
    meshes.push(eye);
  });

  // 3. Twin Sculpted Side Mandible Heads / Armored Pincers
  const leftLimb = new TransformNode(`baronManL_${uid}`, scene);
  leftLimb.position.set(-0.54, 1.24, 0.12);
  leftLimb.parent = bodyGroup;
  const rightLimb = new TransformNode(`baronManR_${uid}`, scene);
  rightLimb.position.set(0.54, 1.24, 0.12);
  rightLimb.parent = bodyGroup;

  for (const [side, mNode] of [[-1, leftLimb], [1, rightLimb]] as const) {
    const neck = MeshBuilder.CreateCylinder(`baronPin_${side}_${uid}`, {
      diameterTop: 0.14,
      diameterBottom: 0.24,
      height: 0.62,
      tessellation: 8,
    }, scene);
    neck.rotation.set(0.82, 0, side * 0.48);
    neck.position.set(side * 0.14, 0.04, 0.22);
    neck.material = armorPlate;
    neck.parent = mNode;
    meshes.push(neck);

    const miniHead = MeshBuilder.CreateSphere(`baronMiniH_${side}_${uid}`, {
      diameterX: 0.28,
      diameterY: 0.22,
      diameterZ: 0.34,
      segments: 8,
    }, scene);
    miniHead.position.set(side * 0.26, 0.14, 0.44);
    miniHead.material = carapace;
    miniHead.parent = mNode;
    meshes.push(miniHead);

    const orb = MeshBuilder.CreateSphere(`baronOrb_${side}_${uid}`, { diameter: 0.12, segments: 8 }, scene);
    orb.position.set(side * 0.26, 0.16, 0.58);
    orb.material = acidGlow;
    orb.parent = mNode;
    meshes.push(orb);
  }

  return {
    bodyGroup,
    headNode,
    leftLimb,
    rightLimb,
    headHeight: 1.85,
    muzzleOffset: new Vector3(0, 1.28, 0.72),
    baseHoverY: 0,
    label: '3D虚空纳什男爵模型',
  };
}

function buildRuneterraMinion(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  isRanged: boolean,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): MonsterRig {
  // AAA Stylized Runeterra Minions (对标英雄联盟 / 星穹弈境开局三波重盾近战兵 & 秘术法师兵):
  // Rich PBR metallic armor trims, sculpted layered robes, shadowed visor cowls, ornate kite-shield/halberd & crystal wizard staff!
  const bodyGroup = new TransformNode(`minBody_${uid}`, scene);
  bodyGroup.parent = parent;

  const goldTrim = makePbr(scene, `minGold_${uid}`, [0.88, 0.72, 0.30], [0.12, 0.08, 0.02], 0.88, 0.24);
  const darkIron = makePbr(scene, `minIron_${uid}`, [0.22, 0.25, 0.33], [0.02, 0.03, 0.05], 0.82, 0.28);
  const shadowCavity = makePbr(scene, `minFace_${uid}`, [0.05, 0.04, 0.08], [0, 0, 0], 0.05, 0.96);

  if (!isRanged) {
    // === MELEE VANGUARD MINION (暗影重盾近战兵) ===
    const crimsonRobe = makePbr(scene, `minCrim_${uid}`, [0.52, 0.10, 0.16], [0.08, 0.01, 0.02], 0.16, 0.62);
    const steelPlate = makePbr(scene, `minSteel_${uid}`, [0.42, 0.46, 0.56], [0.04, 0.05, 0.08], 0.86, 0.25);
    const eyeGlow = makeGlow(scene, `minEyeM_${uid}`, [1.0, 0.80, 0.22]);
    const bladeGlow = makeGlow(scene, `minBladeG_${uid}`, [1.0, 0.56, 0.18]);
    mats.push(goldTrim, darkIron, shadowCavity, crimsonRobe, steelPlate, eyeGlow, bladeGlow);

    // Armored boots peeking under battle-skirt
    for (const side of [-1, 1]) {
      const boot = MeshBuilder.CreateBox(`minBoot_${side}_${uid}`, { width: 0.18, height: 0.22, depth: 0.26 }, scene);
      boot.position.set(side * 0.18, 0.11, 0.04);
      boot.material = darkIron;
      boot.parent = bodyGroup;
      meshes.push(boot);
    }

    // Layered battle-skirt + golden waist belt + sculpted armored cuirass
    const skirt = MeshBuilder.CreateCylinder(
      `minSkirt_${uid}`,
      { diameterTop: 0.46, diameterBottom: 0.72, height: 0.44, tessellation: 12 },
      scene,
    );
    skirt.position.set(0, 0.34, 0);
    skirt.material = crimsonRobe;
    skirt.parent = bodyGroup;
    meshes.push(skirt);

    const skirtRim = MeshBuilder.CreateTorus(`minSkirtRim_${uid}`, { diameter: 0.70, thickness: 0.045, tessellation: 18 }, scene);
    skirtRim.position.set(0, 0.15, 0);
    skirtRim.material = goldTrim;
    skirtRim.parent = bodyGroup;
    meshes.push(skirtRim);

    const belt = MeshBuilder.CreateCylinder(`minBelt_${uid}`, { diameter: 0.50, height: 0.10, tessellation: 12 }, scene);
    belt.position.set(0, 0.56, 0);
    belt.material = darkIron;
    belt.parent = bodyGroup;
    meshes.push(belt);

    const beltBuckle = MeshBuilder.CreateBox(`minBuckle_${uid}`, { width: 0.14, height: 0.11, depth: 0.08 }, scene);
    beltBuckle.position.set(0, 0.56, 0.24);
    beltBuckle.material = goldTrim;
    beltBuckle.parent = bodyGroup;
    meshes.push(beltBuckle);

    const torso = MeshBuilder.CreateCylinder(
      `minTorso_${uid}`,
      { diameterTop: 0.56, diameterBottom: 0.44, height: 0.44, tessellation: 10 },
      scene,
    );
    torso.position.set(0, 0.80, 0);
    torso.material = steelPlate;
    torso.parent = bodyGroup;
    meshes.push(torso);

    // Front tabard & glowing chest rune sigil
    const tabard = MeshBuilder.CreateBox(`minTabard_${uid}`, { width: 0.24, height: 0.42, depth: 0.05 }, scene);
    tabard.position.set(0, 0.46, 0.26);
    tabard.rotation.x = -0.14;
    tabard.material = crimsonRobe;
    tabard.parent = bodyGroup;
    meshes.push(tabard);

    const chestSigil = MeshBuilder.CreatePolyhedron(`minSigil_${uid}`, { type: 2, size: 0.075 }, scene);
    chestSigil.position.set(0, 0.84, 0.27);
    chestSigil.material = eyeGlow;
    chestSigil.parent = bodyGroup;
    meshes.push(chestSigil);

    // Flowing rear vanguard cape
    const cape = MeshBuilder.CreateBox(`minCape_${uid}`, { width: 0.52, height: 0.68, depth: 0.06 }, scene);
    cape.position.set(0, 0.60, -0.28);
    cape.rotation.x = 0.20;
    cape.material = crimsonRobe;
    cape.parent = bodyGroup;
    meshes.push(cape);

    // Sculpted layered pauldrons with metallic shoulder crests
    for (const side of [-1, 1]) {
      const pauldron = MeshBuilder.CreateSphere(
        `minPauldron_${side}_${uid}`,
        { diameterX: 0.30, diameterY: 0.24, diameterZ: 0.32, segments: 10 },
        scene,
      );
      pauldron.position.set(side * 0.34, 0.96, 0);
      pauldron.material = steelPlate;
      pauldron.parent = bodyGroup;
      meshes.push(pauldron);

      const trim = MeshBuilder.CreateTorus(
        `minPauldronTrim_${side}_${uid}`,
        { diameter: 0.26, thickness: 0.032, tessellation: 14 },
        scene,
      );
      trim.position.set(side * 0.35, 0.91, 0);
      trim.rotation.z = side * 0.35;
      trim.material = goldTrim;
      trim.parent = bodyGroup;
      meshes.push(trim);

      const horn = MeshBuilder.CreateCylinder(
        `minShHorn_${side}_${uid}`,
        { diameterTop: 0.02, diameterBottom: 0.09, height: 0.22, tessellation: 6 },
        scene,
      );
      horn.position.set(side * 0.42, 1.08, -0.02);
      horn.rotation.z = -side * 0.55;
      horn.material = goldTrim;
      horn.parent = bodyGroup;
      meshes.push(horn);
    }

    // Iconic Hooded War-Helm with dark shadowed visor cavity & glowing fierce eyes
    const headNode = new TransformNode(`minHead_${uid}`, scene);
    headNode.position.set(0, 1.14, 0.02);
    headNode.parent = bodyGroup;

    const faceVoid = MeshBuilder.CreateSphere(`minFaceM_${uid}`, { diameter: 0.36, segments: 10 }, scene);
    faceVoid.position.set(0, 0.04, 0.04);
    faceVoid.material = shadowCavity;
    faceVoid.parent = headNode;
    meshes.push(faceVoid);

    const hoodDome = MeshBuilder.CreateSphere(
      `minHoodDome_${uid}`,
      { diameterX: 0.48, diameterY: 0.46, diameterZ: 0.50, segments: 12 },
      scene,
    );
    hoodDome.position.set(0, 0.09, -0.04);
    hoodDome.material = crimsonRobe;
    hoodDome.parent = headNode;
    meshes.push(hoodDome);

    // Swept pointed hood peak + gold forehead crest
    const hoodTail = MeshBuilder.CreateCylinder(
      `minHoodTail_${uid}`,
      { diameterTop: 0.04, diameterBottom: 0.32, height: 0.42, tessellation: 8 },
      scene,
    );
    hoodTail.position.set(0, 0.24, -0.22);
    hoodTail.rotation.x = -0.68;
    hoodTail.material = crimsonRobe;
    hoodTail.parent = headNode;
    meshes.push(hoodTail);

    const browGuard = MeshBuilder.CreateBox(`minBrow_${uid}`, { width: 0.40, height: 0.08, depth: 0.14 }, scene);
    browGuard.position.set(0, 0.14, 0.20);
    browGuard.rotation.x = 0.2;
    browGuard.material = goldTrim;
    browGuard.parent = headNode;
    meshes.push(browGuard);

    // Fierce angled glowing visor eyes
    for (const side of [-1, 1]) {
      const eye = MeshBuilder.CreateBox(`minEyeB_${side}_${uid}`, { width: 0.095, height: 0.045, depth: 0.05 }, scene);
      eye.position.set(side * 0.085, 0.04, 0.21);
      eye.rotation.z = -side * 0.24;
      eye.material = eyeGlow;
      eye.parent = headNode;
      meshes.push(eye);
    }

    // Left Arm: Ornate Kite/Heater Shield with Gold Rim & Glowing Emblem
    const leftLimb = new TransformNode(`minArmL_${uid}`, scene);
    leftLimb.position.set(-0.38, 0.80, 0.10);
    leftLimb.parent = bodyGroup;

    const armL = MeshBuilder.CreateCylinder(`minArmLM_${uid}`, { diameter: 0.14, height: 0.34, tessellation: 8 }, scene);
    armL.position.set(-0.04, -0.10, 0.06);
    armL.rotation.x = 0.4;
    armL.material = darkIron;
    armL.parent = leftLimb;
    meshes.push(armL);

    const shieldPlate = MeshBuilder.CreateBox(`minShieldP_${uid}`, { width: 0.50, height: 0.64, depth: 0.08 }, scene);
    shieldPlate.position.set(-0.14, -0.06, 0.26);
    shieldPlate.rotation.y = 0.28;
    shieldPlate.material = steelPlate;
    shieldPlate.parent = leftLimb;
    meshes.push(shieldPlate);

    const shieldBorder = MeshBuilder.CreateBox(`minShieldB_${uid}`, { width: 0.56, height: 0.70, depth: 0.05 }, scene);
    shieldBorder.position.set(-0.14, -0.06, 0.23);
    shieldBorder.rotation.y = 0.28;
    shieldBorder.material = goldTrim;
    shieldBorder.parent = leftLimb;
    meshes.push(shieldBorder);

    const shieldTip = MeshBuilder.CreateCylinder(`minShieldTip_${uid}`, { diameterTop: 0.44, diameterBottom: 0.04, height: 0.20, tessellation: 4 }, scene);
    shieldTip.position.set(-0.14, -0.46, 0.25);
    shieldTip.rotation.y = Math.PI * 0.25 + 0.28;
    shieldTip.material = goldTrim;
    shieldTip.parent = leftLimb;
    meshes.push(shieldTip);

    const shieldBoss = MeshBuilder.CreatePolyhedron(`minShieldBoss_${uid}`, { type: 2, size: 0.11 }, scene);
    shieldBoss.position.set(-0.12, -0.02, 0.32);
    shieldBoss.material = eyeGlow;
    shieldBoss.parent = leftLimb;
    meshes.push(shieldBoss);

    // Right Arm: Forged Runeterra Halberd / Crescent War-Axe with Glowing Rune Edge
    const rightLimb = new TransformNode(`minArmR_${uid}`, scene);
    rightLimb.position.set(0.38, 0.80, 0.10);
    rightLimb.parent = bodyGroup;

    const armR = MeshBuilder.CreateCylinder(`minArmRM_${uid}`, { diameter: 0.14, height: 0.34, tessellation: 8 }, scene);
    armR.position.set(0.04, -0.10, 0.06);
    armR.rotation.x = 0.4;
    armR.material = darkIron;
    armR.parent = rightLimb;
    meshes.push(armR);

    const shaft = MeshBuilder.CreateCylinder(`minHalbS_${uid}`, { diameter: 0.06, height: 1.18, tessellation: 8 }, scene);
    shaft.position.set(0.10, 0.16, 0.24);
    shaft.rotation.x = 0.42;
    shaft.material = darkIron;
    shaft.parent = rightLimb;
    meshes.push(shaft);

    const collar = MeshBuilder.CreateCylinder(`minHalbC_${uid}`, { diameter: 0.12, height: 0.12, tessellation: 8 }, scene);
    collar.position.set(0.10, 0.56, 0.42);
    collar.rotation.x = 0.42;
    collar.material = goldTrim;
    collar.parent = rightLimb;
    meshes.push(collar);

    const spearTip = MeshBuilder.CreateCylinder(`minHalbTip_${uid}`, { diameterTop: 0.01, diameterBottom: 0.12, height: 0.30, tessellation: 6 }, scene);
    spearTip.position.set(0.10, 0.74, 0.50);
    spearTip.rotation.x = 0.42;
    spearTip.material = steelPlate;
    spearTip.parent = rightLimb;
    meshes.push(spearTip);

    const axeBody = MeshBuilder.CreateBox(`minAxeBody_${uid}`, { width: 0.055, height: 0.34, depth: 0.24 }, scene);
    axeBody.position.set(0.10, 0.52, 0.56);
    axeBody.rotation.x = 0.42;
    axeBody.material = steelPlate;
    axeBody.parent = rightLimb;
    meshes.push(axeBody);

    const axeEdge = MeshBuilder.CreateBox(`minAxeEdge_${uid}`, { width: 0.04, height: 0.38, depth: 0.09 }, scene);
    axeEdge.position.set(0.10, 0.50, 0.69);
    axeEdge.rotation.x = 0.42;
    axeEdge.material = bladeGlow;
    axeEdge.parent = rightLimb;
    meshes.push(axeEdge);

    return {
      bodyGroup,
      headNode,
      leftLimb,
      rightLimb,
      headHeight: 1.66,
      muzzleOffset: new Vector3(0, 0.96, 0.72),
      baseHoverY: 0,
      label: '3D高精暗影重盾近战兵',
    };
  }

  // === RANGED CASTER MINION (虚空秘术远程兵) ===
  const indigoVelvet = makePbr(scene, `minIndigo_${uid}`, [0.24, 0.11, 0.48], [0.06, 0.02, 0.14], 0.18, 0.56);
  const violetTrim = makePbr(scene, `minViolet_${uid}`, [0.46, 0.20, 0.72], [0.12, 0.04, 0.22], 0.24, 0.44);
  const arcaneCyan = makeGlow(scene, `minArcC_${uid}`, [0.42, 0.92, 1.0]);
  const arcaneMagenta = makeGlow(scene, `minArcM_${uid}`, [0.92, 0.44, 1.0]);
  mats.push(goldTrim, darkIron, shadowCavity, indigoVelvet, violetTrim, arcaneCyan, arcaneMagenta);

  // Tapered levitating wizard robe with scalloped golden hem & arcane stole
  const lowerRobe = MeshBuilder.CreateCylinder(
    `minMageRobe_${uid}`,
    { diameterTop: 0.38, diameterBottom: 0.74, height: 0.74, tessellation: 12 },
    scene,
  );
  lowerRobe.position.set(0, 0.44, 0);
  lowerRobe.material = indigoVelvet;
  lowerRobe.parent = bodyGroup;
  meshes.push(lowerRobe);

  const hemRing = MeshBuilder.CreateTorus(`minMageHem_${uid}`, { diameter: 0.72, thickness: 0.045, tessellation: 20 }, scene);
  hemRing.position.set(0, 0.09, 0);
  hemRing.material = goldTrim;
  hemRing.parent = bodyGroup;
  meshes.push(hemRing);

  const sash = MeshBuilder.CreateTorus(`minMageSash_${uid}`, { diameter: 0.44, thickness: 0.05, tessellation: 16 }, scene);
  sash.position.set(0, 0.72, 0);
  sash.material = goldTrim;
  sash.parent = bodyGroup;
  meshes.push(sash);

  const stole = MeshBuilder.CreateBox(`minMageStole_${uid}`, { width: 0.20, height: 0.52, depth: 0.05 }, scene);
  stole.position.set(0, 0.46, 0.27);
  stole.rotation.x = -0.22;
  stole.material = violetTrim;
  stole.parent = bodyGroup;
  meshes.push(stole);

  // High flared arcane mantle collar
  const mantle = MeshBuilder.CreateCylinder(
    `minMantle_${uid}`,
    { diameterTop: 0.64, diameterBottom: 0.42, height: 0.26, tessellation: 10 },
    scene,
  );
  mantle.position.set(0, 0.90, -0.02);
  mantle.material = violetTrim;
  mantle.parent = bodyGroup;
  meshes.push(mantle);

  const collarRim = MeshBuilder.CreateTorus(`minCollarRim_${uid}`, { diameter: 0.62, thickness: 0.036, tessellation: 18 }, scene);
  collarRim.position.set(0, 1.02, -0.02);
  collarRim.material = goldTrim;
  collarRim.parent = bodyGroup;
  meshes.push(collarRim);

  // Iconic Stylized Curved Pointed Wizard Hat + Shadowed Face + Luminous Arcane Eyes!
  const headNode = new TransformNode(`minMageHead_${uid}`, scene);
  headNode.position.set(0, 1.12, 0.02);
  headNode.parent = bodyGroup;

  const faceVoid = MeshBuilder.CreateSphere(`minMageFace_${uid}`, { diameter: 0.34, segments: 10 }, scene);
  faceVoid.position.set(0, 0.02, 0.02);
  faceVoid.material = shadowCavity;
  faceVoid.parent = headNode;
  meshes.push(faceVoid);

  for (const side of [-1, 1]) {
    const eye = MeshBuilder.CreateSphere(`minMageEye_${side}_${uid}`, { diameter: 0.075, segments: 8 }, scene);
    eye.position.set(side * 0.08, 0.02, 0.16);
    eye.material = arcaneCyan;
    eye.parent = headNode;
    meshes.push(eye);
  }

  // Broad wizard hat brim + gold hatband + 2-segment gracefully bent pointed spire!
  const hatBrim = MeshBuilder.CreateCylinder(
    `minHatBrim_${uid}`,
    { diameterTop: 0.48, diameterBottom: 0.86, height: 0.09, tessellation: 14 },
    scene,
  );
  hatBrim.position.set(0, 0.16, 0);
  hatBrim.rotation.x = -0.10;
  hatBrim.material = indigoVelvet;
  hatBrim.parent = headNode;
  meshes.push(hatBrim);

  const hatBand = MeshBuilder.CreateTorus(`minHatBand_${uid}`, { diameter: 0.44, thickness: 0.045, tessellation: 16 }, scene);
  hatBand.position.set(0, 0.22, -0.02);
  hatBand.rotation.x = -0.10;
  hatBand.material = goldTrim;
  hatBand.parent = headNode;
  meshes.push(hatBand);

  const hatMid = MeshBuilder.CreateCylinder(
    `minHatMid_${uid}`,
    { diameterTop: 0.20, diameterBottom: 0.44, height: 0.38, tessellation: 10 },
    scene,
  );
  hatMid.position.set(0, 0.40, -0.06);
  hatMid.rotation.x = -0.26;
  hatMid.material = indigoVelvet;
  hatMid.parent = headNode;
  meshes.push(hatMid);

  const hatTip = MeshBuilder.CreateCylinder(
    `minHatTip_${uid}`,
    { diameterTop: 0.02, diameterBottom: 0.20, height: 0.34, tessellation: 8 },
    scene,
  );
  hatTip.position.set(0.03, 0.62, -0.22);
  hatTip.rotation.x = -0.82;
  hatTip.rotation.z = -0.18;
  hatTip.material = violetTrim;
  hatTip.parent = headNode;
  meshes.push(hatTip);

  const hatCharm = MeshBuilder.CreatePolyhedron(`minHatCharm_${uid}`, { type: 2, size: 0.07 }, scene);
  hatCharm.position.set(0.06, 0.66, -0.36);
  hatCharm.material = arcaneMagenta;
  hatCharm.parent = headNode;
  meshes.push(hatCharm);

  // Floating spinning celestial rune ring behind the caster's back!
  const floatProp = new TransformNode(`minMageHalo_${uid}`, scene);
  floatProp.position.set(0, 0.96, -0.34);
  floatProp.parent = bodyGroup;

  const backRing = MeshBuilder.CreateTorus(`minBackRing_${uid}`, { diameter: 0.62, thickness: 0.032, tessellation: 20 }, scene);
  backRing.rotation.x = Math.PI * 0.5;
  backRing.material = goldTrim;
  backRing.parent = floatProp;
  meshes.push(backRing);

  for (let i = 0; i < 3; i++) {
    const a = (Math.PI * 2 * i) / 3;
    const shard = MeshBuilder.CreatePolyhedron(`minBackShard_${i}_${uid}`, { type: 2, size: 0.06 }, scene);
    shard.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0);
    shard.material = i === 0 ? arcaneCyan : arcaneMagenta;
    shard.parent = floatProp;
    meshes.push(shard);
  }

  // Left Arm: Extended spell-casting sleeve with glowing arcane wisp orb
  const leftLimb = new TransformNode(`minMageArmL_${uid}`, scene);
  leftLimb.position.set(-0.34, 0.78, 0.10);
  leftLimb.parent = bodyGroup;

  const sleeveL = MeshBuilder.CreateCylinder(
    `minSleeveL_${uid}`,
    { diameterTop: 0.14, diameterBottom: 0.24, height: 0.34, tessellation: 8 },
    scene,
  );
  sleeveL.position.set(-0.04, -0.08, 0.12);
  sleeveL.rotation.x = 0.72;
  sleeveL.material = indigoVelvet;
  sleeveL.parent = leftLimb;
  meshes.push(sleeveL);

  const wisp = MeshBuilder.CreatePolyhedron(`minWisp_${uid}`, { type: 1, size: 0.095 }, scene);
  wisp.position.set(-0.08, -0.04, 0.34);
  wisp.material = arcaneCyan;
  wisp.parent = leftLimb;
  meshes.push(wisp);

  // Right Arm: Sculpted Ornate Celestial Staff + Crescent Cradle + Faceted Floating Crystal!
  const rightLimb = new TransformNode(`minMageArmR_${uid}`, scene);
  rightLimb.position.set(0.34, 0.78, 0.10);
  rightLimb.parent = bodyGroup;

  const sleeveR = MeshBuilder.CreateCylinder(
    `minSleeveR_${uid}`,
    { diameterTop: 0.14, diameterBottom: 0.24, height: 0.34, tessellation: 8 },
    scene,
  );
  sleeveR.position.set(0.04, -0.08, 0.10);
  sleeveR.rotation.x = 0.55;
  sleeveR.material = indigoVelvet;
  sleeveR.parent = rightLimb;
  meshes.push(sleeveR);

  const staff = MeshBuilder.CreateCylinder(`minStaffS_${uid}`, { diameter: 0.055, height: 1.24, tessellation: 8 }, scene);
  staff.position.set(0.10, 0.14, 0.22);
  staff.rotation.x = 0.22;
  staff.material = darkIron;
  staff.parent = rightLimb;
  meshes.push(staff);

  const staffCradle = MeshBuilder.CreateTorus(
    `minStaffCradle_${uid}`,
    { diameter: 0.28, thickness: 0.042, tessellation: 16 },
    scene,
  );
  staffCradle.position.set(0.10, 0.78, 0.36);
  staffCradle.rotation.y = Math.PI * 0.5;
  staffCradle.material = goldTrim;
  staffCradle.parent = rightLimb;
  meshes.push(staffCradle);

  const staffCrystal = MeshBuilder.CreatePolyhedron(`minStaffCrys_${uid}`, { type: 2, size: 0.125 }, scene);
  staffCrystal.position.set(0.10, 0.78, 0.36);
  staffCrystal.material = arcaneMagenta;
  staffCrystal.parent = rightLimb;
  meshes.push(staffCrystal);

  return {
    bodyGroup,
    headNode,
    leftLimb,
    rightLimb,
    floatProp,
    headHeight: 1.78,
    muzzleOffset: new Vector3(0, 1.02, 0.72),
    baseHoverY: 0.18,
    label: '3D高精虚空秘术远程兵',
  };
}

export function createPvEMonsterView(
  scene: Scene,
  modelKey: PvEMonsterKind,
  uid: string,
  team: Team,
  shadowGenerator: ShadowGenerator,
): LoadedCharacterView {
  const root = new TransformNode(`unit_root_${uid}`, scene);
  const modelRoot = new TransformNode(`unit_model_${uid}`, scene);
  modelRoot.parent = root;

  const mats: (PBRMaterial | StandardMaterial)[] = [];
  const meshes: Mesh[] = [];

  let rig: MonsterRig;
  switch (modelKey) {
    case 'pve_krug':
      rig = buildKrug(scene, uid, modelRoot, mats, meshes);
      break;
    case 'pve_wolf':
      rig = buildShadowWolf(scene, uid, modelRoot, mats, meshes);
      break;
    case 'pve_raptor':
      rig = buildCrimsonRaptor(scene, uid, modelRoot, mats, meshes);
      break;
    case 'pve_dragon':
      rig = buildElderDragon(scene, uid, modelRoot, mats, meshes);
      break;
    case 'pve_baron':
      rig = buildBaronNashor(scene, uid, modelRoot, mats, meshes);
      break;
    case 'pve_minion_ranged':
      rig = buildRuneterraMinion(scene, uid, modelRoot, true, mats, meshes);
      break;
    case 'pve_minion_melee':
    default:
      rig = buildRuneterraMinion(scene, uid, modelRoot, false, mats, meshes);
      break;
  }

  // Register pickable metadata & shadows on all creature submeshes
  const origEmissive = new Map<PBRMaterial | StandardMaterial, Color3>();
  const origAlbedo = new Map<PBRMaterial, Color3>();
  for (const m of mats) {
    origEmissive.set(m, m.emissiveColor.clone());
    if (m instanceof PBRMaterial && m.albedoColor) {
      origAlbedo.set(m, m.albedoColor.clone());
    }
  }
  for (const mesh of meshes) {
    mesh.isPickable = true;
    mesh.metadata = { unitUid: uid };
    shadowGenerator.addShadowCaster(mesh, false);
  }

  let bossSealNode: TransformNode | null = null;
  let bossOrbitNode: TransformNode | null = null;

  // Ground team rune ring
  const ringHex = team === 'player' ? '#4ce6ff' : '#ff5268';
  const ringTex = createRuneRingTexture(scene, ringHex);
  const ringMat = new StandardMaterial(`pveRingMat_${uid}`, scene);
  ringMat.diffuseTexture = ringTex;
  ringMat.emissiveTexture = ringTex;
  ringMat.opacityTexture = ringTex;
  ringMat.emissiveColor = Color3.FromHexString(ringHex);
  ringMat.disableLighting = true;
  ringMat.backFaceCulling = false;

  const groundRing = MeshBuilder.CreateGround(`pveRing_${uid}`, { width: 1.45, height: 1.45 }, scene);
  groundRing.position.y = 0.04;
  groundRing.material = ringMat;
  groundRing.parent = root;
  groundRing.isVisible = false;
  groundRing.isPickable = false;

  // Stun indicator ring
  const stunMat = new StandardMaterial(`pveStunMat_${uid}`, scene);
  stunMat.emissiveColor = new Color3(1, 0.88, 0.25);
  stunMat.disableLighting = true;
  const stunRing = MeshBuilder.CreateTorus(`pveStun_${uid}`, { diameter: 0.72, thickness: 0.06, tessellation: 14 }, scene);
  stunRing.position.y = rig.headHeight + 0.15;
  stunRing.material = stunMat;
  stunRing.parent = root;
  stunRing.isVisible = false;
  stunRing.isPickable = false;

  let currentAnim: UnitAnimState = 'idle';
  let animPhase = Math.random() * Math.PI * 2;
  let attackPulse = 0;
  let starScale = 1.0;
  let bossScaleMult = 1.0;
  const getTotalScale = () => starScale * bossScaleMult;
  let isDead = false;
  let isHitFlash = false;
  let isChilled = false;

  const refreshTint = (): void => {
    for (const m of mats) {
      const base = origEmissive.get(m) ?? Color3.Black();
      if (isHitFlash) {
        m.emissiveColor = base.add(new Color3(0.32, 0.24, 0.18));
      } else if (isChilled) {
        m.emissiveColor = base.add(new Color3(0.08, 0.22, 0.42));
      } else {
        m.emissiveColor.copyFrom(base);
      }
    }
  };

  return {
    root,
    modelRoot,
    sourceLabel: rig.label,
    playAnim(state: UnitAnimState, _speedRatio = 1, forceRestart = false) {
      if (state === 'attack' || state === 'cast' || state === 'spin') {
        attackPulse = 1.0;
      }
      if (state === 'death') {
        isDead = true;
      }
      if (forceRestart || currentAnim !== state) {
        currentAnim = state;
      }
    },
    setHitFlash(active: boolean) {
      isHitFlash = active;
      refreshTint();
    },
    setChilled(chilled: boolean) {
      isChilled = chilled;
      refreshTint();
    },
    setShielded() {
      // PvE monsters rarely gain shields; no-op visual kept lightweight
    },
    setRagnarok() {},
    setStarVisual(star: 1 | 2 | 3, _role?: HeroRole, _cost?: number) {
      // NEVER overwrite bossScaleMult! Keep starScale & bossScaleMult orthogonal so Raid Bosses ALWAYS stay colossal!
      starScale = star === 3 ? 1.2 : star === 2 ? 1.1 : 1.0;
      modelRoot.scaling.setAll(getTotalScale());
    },
    setBossVisual(bossScale: number) {
      // True Colossal Raid Boss Presence (#1): towering 2.45x–3.35x giant volume towering over ALL champions!
      bossScaleMult = bossScale > 1.05 ? Math.max(2.45, bossScale * 1.48) : 1.0;
      const total = getTotalScale();
      modelRoot.scaling.setAll(total);
      groundRing.scaling.setAll(Math.min(3.4, total * 1.18));
      if (bossSealNode) {
        bossSealNode.dispose(false, true);
        bossSealNode = null;
        bossOrbitNode = null;
      }
    },
    setDeathMarked() {},
    setStunnedVisual(stunned: boolean) {
      stunRing.isVisible = stunned && !isDead;
    },
    updateVisualEffects(dt: number) {
      animPhase += dt * (currentAnim === 'move' ? 8.5 : 3.4);
      if (attackPulse > 0) {
        attackPulse = Math.max(0, attackPulse - dt * 3.2);
      }
      if (stunRing.isVisible) {
        stunRing.rotation.y += dt * 4.0;
      }
      if (bossOrbitNode && !isDead) {
        bossOrbitNode.rotation.y -= dt * 1.45;
      }

      if (isDead) {
        // Sunken battlefield relief corpse (#4): topple flat & sink low so live units remain 100% readable!
        const total = getTotalScale();
        rig.bodyGroup.rotation.x = Math.min(Math.PI * 0.48, rig.bodyGroup.rotation.x + dt * 5.2);
        rig.bodyGroup.position.y = Math.max(-0.32, rig.bodyGroup.position.y - dt * 1.6);
        modelRoot.scaling.y = Math.max(total * 0.52, modelRoot.scaling.y - dt * total * 1.1);
        return;
      }

      // Smooth creature-specific procedural motion!
      const bob = Math.sin(animPhase) * (currentAnim === 'move' ? 0.08 : 0.04);
      const lunge = Math.sin(attackPulse * Math.PI) * 0.36;
      rig.bodyGroup.position.y = rig.baseHoverY + bob;
      rig.bodyGroup.position.z = lunge;
      rig.bodyGroup.rotation.x = currentAnim === 'move' ? 0.10 : attackPulse > 0 ? 0.22 * Math.sin(attackPulse * Math.PI) : 0;

      if (rig.leftLimb && rig.rightLimb) {
        const swing =
          attackPulse > 0
            ? -Math.sin(attackPulse * Math.PI) * 1.15
            : currentAnim === 'move'
              ? Math.sin(animPhase) * 0.55
              : Math.sin(animPhase * 0.7) * 0.08;
        rig.leftLimb.rotation.x = swing;
        rig.rightLimb.rotation.x = attackPulse > 0 ? swing : -swing;
      }
      if (rig.wingLeft && rig.wingRight) {
        const flap = Math.sin(animPhase * 1.6) * (attackPulse > 0 ? 0.55 : 0.32);
        rig.wingLeft.rotation.z = flap;
        rig.wingRight.rotation.z = -flap;
      }
      if (rig.tailNode) {
        rig.tailNode.rotation.y = Math.sin(animPhase * 1.2) * 0.35;
      }
      if (rig.headNode) {
        rig.headNode.rotation.x = Math.sin(animPhase * 0.8) * 0.06 + (attackPulse > 0 ? -0.18 : 0);
      }
      if (rig.floatProp) {
        rig.floatProp.rotation.z += dt * (attackPulse > 0 ? 5.2 : 1.85);
      }
    },
    setUntargetableGhost(ghost: boolean) {
      modelRoot.setEnabled(!ghost);
    },
    setDeadVisual(dead: boolean) {
      isDead = dead;
      groundRing.isVisible = false;
      if (bossSealNode) bossSealNode.setEnabled(false);
      if (dead) {
        stunRing.isVisible = false;
        const slate = new Color3(0.18, 0.21, 0.27);
        for (const m of mats) {
          m.emissiveColor = Color3.Black();
          if (m instanceof PBRMaterial) {
            const orig = origAlbedo.get(m);
            if (orig) m.albedoColor = Color3.Lerp(orig, slate, 0.72);
          }
        }
        for (const mesh of meshes) {
          mesh.visibility = 0.62;
          shadowGenerator.removeShadowCaster(mesh);
        }
      } else {
        rig.bodyGroup.rotation.x = 0;
        rig.bodyGroup.position.y = rig.baseHoverY;
        modelRoot.scaling.setAll(getTotalScale());
        for (const m of mats) {
          m.emissiveColor.copyFrom(origEmissive.get(m) ?? Color3.Black());
          if (m instanceof PBRMaterial) {
            const orig = origAlbedo.get(m);
            if (orig) m.albedoColor.copyFrom(orig);
          }
        }
        for (const mesh of meshes) {
          mesh.visibility = 1.0;
          shadowGenerator.addShadowCaster(mesh, false);
        }
      }
    },
    setCorpseFade(alpha: number) {
      const clamped = Math.max(0, Math.min(1, alpha));
      for (const mesh of meshes) {
        mesh.visibility = clamped;
      }
    },
    setSelected(selected: boolean) {
      groundRing.isVisible = Boolean(selected) && !isDead;
      ringMat.emissiveColor = selected
        ? new Color3(1.0, 0.88, 0.32)
        : Color3.FromHexString(ringHex);
    },
    setGoldenStasis(active: boolean) {
      for (const m of mats) {
        m.emissiveColor = active ? new Color3(0.65, 0.45, 0.08) : (origEmissive.get(m) ?? Color3.Black()).clone();
      }
    },
    getHeadWorldPosition() {
      return root.position.add(new Vector3(0, rig.headHeight * getTotalScale(), 0));
    },
    getMuzzleWorldPosition() {
      return root.position.add(rig.muzzleOffset.scale(getTotalScale()));
    },
    dispose() {
      for (const m of meshes) {
        shadowGenerator.removeShadowCaster(m);
        m.dispose();
      }
      for (const mat of mats) mat.dispose();
      if (bossSealNode) bossSealNode.dispose(false, true);
      groundRing.dispose();
      ringMat.dispose();
      stunRing.dispose();
      stunMat.dispose();
      modelRoot.dispose();
      root.dispose();
    },
  };
}
