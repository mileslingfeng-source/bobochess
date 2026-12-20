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

export type SummonModelKind =
  | 'summon_thex' // Trait Persistent Equipable Summon: Piltover Hextech Mech T-Hex!
  | 'summon_tibbers' // Spell Temporary Summon: Annie's Fiery Giant Bear Tibbers!
  | 'summon_voidling' // Spell Temporary Summon: Kassadin / Bel'Veth Voidling!
  | 'summon_sand_soldier' // Spell Temporary Summon: Azir Shuriman Sand Soldier!
  | 'summon_void_remora' // Trait Combat Boss Tier 1 (2 Void): Void Remora Beast!
  | 'summon_rift_herald' // Trait Combat Boss Tier 2 (3 Void): Rift Herald Juggernaut!
  | 'summon_void_baron'; // Trait Combat Boss Tier 3 (4 Void): Supreme Baron Nashor Lord!

const SUMMON_KEYS = new Set<string>([
  'summon_thex',
  'summon_tibbers',
  'summon_voidling',
  'summon_sand_soldier',
  'summon_void_remora',
  'summon_rift_herald',
  'summon_void_baron',
]);

export function isSummonModelKey(key: ModelKey): key is SummonModelKind {
  return SUMMON_KEYS.has(key);
}

interface SummonRig {
  bodyGroup: TransformNode;
  headNode?: TransformNode;
  jawNode?: TransformNode;
  leftLimb?: TransformNode;
  rightLimb?: TransformNode;
  tailNode?: TransformNode;
  orbitNode?: TransformNode;
  enragedFormNode?: TransformNode;
  headHeight: number;
  muzzleOffset: Vector3;
  baseHoverY: number;
  defaultScale: number;
  label: string;
}

function makePbr(
  scene: Scene,
  name: string,
  hex: string,
  metallic = 0.35,
  roughness = 0.45,
  emissiveHex?: string,
  emissiveScale = 0.35,
): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = Color3.FromHexString(hex);
  m.metallic = metallic;
  m.roughness = roughness;
  m.emissiveColor = emissiveHex ? Color3.FromHexString(emissiveHex).scale(emissiveScale) : Color3.Black();
  return m;
}

function makeGlow(scene: Scene, name: string, hex: string, alpha = 1): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  const c = Color3.FromHexString(hex);
  m.emissiveColor = c;
  m.diffuseColor = c;
  m.disableLighting = true;
  if (alpha < 1) {
    m.alpha = alpha;
    m.backFaceCulling = false;
  }
  return m;
}

function addMesh(mesh: Mesh, parent: TransformNode, mat: PBRMaterial | StandardMaterial, meshes: Mesh[]): Mesh {
  mesh.parent = parent;
  mesh.material = mat;
  meshes.push(mesh);
  return mesh;
}

/**
 * 1. Piltover Hextech Mech T-Hex (星能机械霸王龙 — 形态二常驻可穿装备召唤物!)
 */
function buildHextechTHex(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): SummonRig {
  const brass = makePbr(scene, `thxBrass_${uid}`, '#d4a33b', 0.82, 0.28, '#ffb830', 0.14);
  const steel = makePbr(scene, `thxSteel_${uid}`, '#2b3d59', 0.72, 0.35);
  const hexCyan = makeGlow(scene, `thxCyan_${uid}`, '#48f0ff');
  const hexGold = makeGlow(scene, `thxGold_${uid}`, '#ffd85c');
  mats.push(brass, steel, hexCyan, hexGold);

  const bodyGroup = new TransformNode(`thxBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Heavy armored mechanical torso tilted forward like a T-Rex
  const torso = addMesh(
    MeshBuilder.CreateBox(`thxTorso_${uid}`, { width: 1.05, height: 0.92, depth: 1.48 }, scene),
    bodyGroup,
    steel,
    meshes,
  );
  torso.position.set(0, 1.15, -0.05);
  torso.rotation.x = 0.22;

  // Brass dorsal armor plates & glowing Hextech reactor core
  const reactor = addMesh(
    MeshBuilder.CreateCylinder(`thxCore_${uid}`, { diameter: 0.56, height: 0.36, tessellation: 14 }, scene),
    bodyGroup,
    hexCyan,
    meshes,
  );
  reactor.position.set(0, 1.24, 0.58);
  reactor.rotation.x = Math.PI * 0.5;

  for (let i = 0; i < 3; i++) {
    const fin = addMesh(
      MeshBuilder.CreateBox(`thxFin_${uid}_${i}`, { width: 0.26, height: 0.42 - i * 0.06, depth: 0.32 }, scene),
      bodyGroup,
      brass,
      meshes,
    );
    fin.position.set(0, 1.66 - i * 0.08, 0.15 - i * 0.42);
    fin.rotation.x = -0.3;
  }

  // Twin shoulder Hextech plasma cannons
  for (const s of [-1, 1]) {
    const mount = addMesh(
      MeshBuilder.CreateCylinder(`thxCan_${uid}_${s}`, { diameter: 0.26, height: 0.86, tessellation: 10 }, scene),
      bodyGroup,
      brass,
      meshes,
    );
    mount.position.set(s * 0.68, 1.52, 0.18);
    mount.rotation.x = Math.PI * 0.5;
    const tip = addMesh(
      MeshBuilder.CreateTorus(`thxTip_${uid}_${s}`, { diameter: 0.26, thickness: 0.06, tessellation: 12 }, scene),
      bodyGroup,
      hexCyan,
      meshes,
    );
    tip.position.set(s * 0.68, 1.52, 0.62);
    tip.rotation.x = Math.PI * 0.5;
  }

  // Fierce T-Rex mechanical head + articulated jaw + cyan visor eyes
  const headNode = new TransformNode(`thxHead_${uid}`, scene);
  headNode.parent = bodyGroup;
  headNode.position.set(0, 1.88, 0.72);

  const skull = addMesh(
    MeshBuilder.CreateBox(`thxSkull_${uid}`, { width: 0.84, height: 0.52, depth: 1.05 }, scene),
    headNode,
    brass,
    meshes,
  );
  skull.position.set(0, 0.12, 0.25);

  const visor = addMesh(
    MeshBuilder.CreateBox(`thxEye_${uid}`, { width: 0.88, height: 0.16, depth: 0.26 }, scene),
    headNode,
    hexCyan,
    meshes,
  );
  visor.position.set(0, 0.2, 0.48);

  const jawNode = new TransformNode(`thxJaw_${uid}`, scene);
  jawNode.parent = headNode;
  jawNode.position.set(0, -0.14, 0.08);
  const jaw = addMesh(
    MeshBuilder.CreateBox(`thxJawM_${uid}`, { width: 0.74, height: 0.22, depth: 0.88 }, scene),
    jawNode,
    steel,
    meshes,
  );
  jaw.position.set(0, -0.05, 0.36);

  // Heavy stomping mech legs
  const leftLimb = new TransformNode(`thxLegL_${uid}`, scene);
  leftLimb.parent = bodyGroup;
  leftLimb.position.set(-0.56, 0.82, -0.1);
  const lThigh = addMesh(MeshBuilder.CreateBox(`thxLT_${uid}`, { width: 0.36, height: 0.78, depth: 0.44 }, scene), leftLimb, brass, meshes);
  lThigh.position.y = -0.35;
  const lFoot = addMesh(MeshBuilder.CreateBox(`thxLF_${uid}`, { width: 0.48, height: 0.22, depth: 0.72 }, scene), leftLimb, steel, meshes);
  lFoot.position.set(0, -0.72, 0.14);

  const rightLimb = new TransformNode(`thxLegR_${uid}`, scene);
  rightLimb.parent = bodyGroup;
  rightLimb.position.set(0.56, 0.82, -0.1);
  const rThigh = addMesh(MeshBuilder.CreateBox(`thxRT_${uid}`, { width: 0.36, height: 0.78, depth: 0.44 }, scene), rightLimb, brass, meshes);
  rThigh.position.y = -0.35;
  const rFoot = addMesh(MeshBuilder.CreateBox(`thxRF_${uid}`, { width: 0.48, height: 0.22, depth: 0.72 }, scene), rightLimb, steel, meshes);
  rFoot.position.set(0, -0.72, 0.14);

  // Articulated segmented mechanical tail
  const tailNode = new TransformNode(`thxTail_${uid}`, scene);
  tailNode.parent = bodyGroup;
  tailNode.position.set(0, 1.02, -0.78);
  for (let i = 0; i < 3; i++) {
    const seg = addMesh(
      MeshBuilder.CreateBox(`thxTailSeg_${uid}_${i}`, { width: 0.48 - i * 0.12, height: 0.38 - i * 0.08, depth: 0.56 }, scene),
      tailNode,
      i % 2 === 0 ? steel : brass,
      meshes,
    );
    seg.position.set(0, -i * 0.08, -0.25 - i * 0.46);
  }

  return {
    bodyGroup,
    headNode,
    jawNode,
    leftLimb,
    rightLimb,
    tailNode,
    headHeight: 2.55,
    muzzleOffset: new Vector3(0, 1.75, 1.3),
    baseHoverY: 0,
    defaultScale: 1.15,
    label: '星能机械霸王龙 T-Hex',
  };
}

/**
 * 2. Annie's Fiery Giant Bear Tibbers (烈焰巨熊 · 提伯斯 — 形态一唯一技能召唤物!)
 * Authentic LoL/TFT Tibbers: hulking charred-crimson stitched bear, blazing flame mane, horns, fanged snout & magma claws!
 */
function buildTibbersBear(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): SummonRig {
  const fur = makePbr(scene, `tibFur_${uid}`, '#4a1812', 0.14, 0.84, '#d9320e', 0.22);
  const darkFur = makePbr(scene, `tibDFur_${uid}`, '#2b0d0a', 0.16, 0.88, '#8a1c08', 0.14);
  const belly = makePbr(scene, `tibBel_${uid}`, '#8f3f24', 0.12, 0.78, '#ff5e14', 0.2);
  const flame = makeGlow(scene, `tibFlm_${uid}`, '#ff7418');
  const hotCore = makeGlow(scene, `tibHot_${uid}`, '#ffd84d');
  const eyes = makeGlow(scene, `tibEye_${uid}`, '#fff475');
  mats.push(fur, darkFur, belly, flame, hotCore, eyes);

  const bodyGroup = new TransformNode(`tibBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Hulking hunched bear torso + stitched ember belly
  const torso = addMesh(
    MeshBuilder.CreateSphere(`tibTorso_${uid}`, { diameterX: 1.46, diameterY: 1.52, diameterZ: 1.28, segments: 12 }, scene),
    bodyGroup,
    fur,
    meshes,
  );
  torso.position.set(0, 1.08, -0.04);

  const hunch = addMesh(
    MeshBuilder.CreateSphere(`tibHunch_${uid}`, { diameterX: 1.38, diameterY: 0.74, diameterZ: 1.05, segments: 10 }, scene),
    bodyGroup,
    darkFur,
    meshes,
  );
  hunch.position.set(0, 1.62, -0.14);

  const tummy = addMesh(
    MeshBuilder.CreateSphere(`tibTum_${uid}`, { diameterX: 0.96, diameterY: 1.06, diameterZ: 0.42, segments: 10 }, scene),
    bodyGroup,
    belly,
    meshes,
  );
  tummy.position.set(0, 0.98, 0.5);

  // Blazing flame collar / mane spikes around Tibbers' neck & shoulders
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const sp = addMesh(
      MeshBuilder.CreateCylinder(`tibMane_${uid}_${i}`, { diameterTop: 0.02, diameterBottom: 0.24, height: 0.56 + (i % 2) * 0.16, tessellation: 5 }, scene),
      bodyGroup,
      i % 2 === 0 ? flame : hotCore,
      meshes,
    );
    sp.position.set(Math.cos(ang) * 0.64, 1.72, Math.sin(ang) * 0.52 - 0.06);
    sp.rotation.z = -Math.cos(ang) * 0.42;
    sp.rotation.x = Math.sin(ang) * 0.32;
  }

  // Fierce bear head + snout + articulated jaw + glowing button-fire eyes + curved horns
  const headNode = new TransformNode(`tibHead_${uid}`, scene);
  headNode.parent = bodyGroup;
  headNode.position.set(0, 1.92, 0.26);
  addMesh(MeshBuilder.CreateSphere(`tibHd_${uid}`, { diameterX: 0.98, diameterY: 0.88, diameterZ: 0.92, segments: 12 }, scene), headNode, fur, meshes);

  const snout = addMesh(MeshBuilder.CreateSphere(`tibSn_${uid}`, { diameterX: 0.52, diameterY: 0.36, diameterZ: 0.48, segments: 10 }, scene), headNode, belly, meshes);
  snout.position.set(0, -0.06, 0.44);

  const jawNode = new TransformNode(`tibJaw_${uid}`, scene);
  jawNode.parent = headNode;
  jawNode.position.set(0, -0.22, 0.22);
  addMesh(MeshBuilder.CreateBox(`tibJawM_${uid}`, { width: 0.44, height: 0.16, depth: 0.42 }, scene), jawNode, darkFur, meshes).position.set(0, -0.04, 0.18);

  for (const s of [-1, 1]) {
    const ear = addMesh(MeshBuilder.CreateSphere(`tibEar_${uid}_${s}`, { diameter: 0.34, segments: 8 }, scene), headNode, darkFur, meshes);
    ear.position.set(s * 0.38, 0.42, -0.04);
    const horn = addMesh(MeshBuilder.CreateCylinder(`tibHrn_${uid}_${s}`, { diameterTop: 0.03, diameterBottom: 0.16, height: 0.46, tessellation: 6 }, scene), headNode, hotCore, meshes);
    horn.position.set(s * 0.32, 0.46, 0.14);
    horn.rotation.z = -s * 0.48;
    horn.rotation.x = 0.28;
    const eye = addMesh(MeshBuilder.CreateSphere(`tibEyeM_${uid}_${s}`, { diameter: 0.19, segments: 8 }, scene), headNode, eyes, meshes);
    eye.position.set(s * 0.22, 0.1, 0.42);
    const fang = addMesh(MeshBuilder.CreateCylinder(`tibFng_${uid}_${s}`, { diameterTop: 0.01, diameterBottom: 0.07, height: 0.16, tessellation: 4 }, scene), jawNode, hotCore, meshes);
    fang.position.set(s * 0.14, 0.08, 0.34);
  }

  // Heavy smashing bear arms with glowing magma claws
  const leftLimb = new TransformNode(`tibArmL_${uid}`, scene);
  leftLimb.parent = bodyGroup;
  leftLimb.position.set(-0.84, 1.44, 0.12);
  addMesh(MeshBuilder.CreateCapsule(`tibLA_${uid}`, { radius: 0.28, height: 1.04 }, scene), leftLimb, fur, meshes).position.y = -0.4;
  for (let c = -1; c <= 1; c++) {
    const claw = addMesh(MeshBuilder.CreateCylinder(`tibLC_${uid}_${c}`, { diameterTop: 0.015, diameterBottom: 0.09, height: 0.34, tessellation: 5 }, scene), leftLimb, flame, meshes);
    claw.position.set(c * 0.12, -0.94, 0.16);
    claw.rotation.x = 0.45;
  }

  const rightLimb = new TransformNode(`tibArmR_${uid}`, scene);
  rightLimb.parent = bodyGroup;
  rightLimb.position.set(0.84, 1.44, 0.12);
  addMesh(MeshBuilder.CreateCapsule(`tibRA_${uid}`, { radius: 0.28, height: 1.04 }, scene), rightLimb, fur, meshes).position.y = -0.4;
  for (let c = -1; c <= 1; c++) {
    const claw = addMesh(MeshBuilder.CreateCylinder(`tibRC_${uid}_${c}`, { diameterTop: 0.015, diameterBottom: 0.09, height: 0.34, tessellation: 5 }, scene), rightLimb, flame, meshes);
    claw.position.set(c * 0.12, -0.94, 0.16);
    claw.rotation.x = 0.45;
  }

  // Heavy bear legs & clawed feet
  for (const s of [-1, 1]) {
    const foot = addMesh(MeshBuilder.CreateCylinder(`tibFt_${uid}_${s}`, { diameterTop: 0.46, diameterBottom: 0.54, height: 0.48, tessellation: 10 }, scene), bodyGroup, darkFur, meshes);
    foot.position.set(s * 0.42, 0.24, 0.08);
  }

  // === ENRAGED VOLCANIC INFERNO BEAR TRANSFORMATION RIG (Charred Obsidian + Crimson Magma — NOT all-gold!) ===
  const enragedFormNode = new TransformNode(`tibEnraged_${uid}`, scene);
  enragedFormNode.parent = bodyGroup;
  const moltenArmor = makePbr(scene, `tibMolten_${uid}`, '#1c090a', 0.65, 0.34, '#b8250e', 0.42);
  const crimsonEmber = makeGlow(scene, `tibSolar_${uid}`, '#e63b14');
  const crimsonCore = makeGlow(scene, `tibCrim_${uid}`, '#ff5c24');
  mats.push(moltenArmor, crimsonEmber, crimsonCore);

  // 1. Sculpted Obsidian-Magma Demon Horns + Armored Volcanic Shoulder Pauldrons (compact, fierce proportions)
  for (const s of [-1, 1]) {
    const bigHorn = addMesh(
      MeshBuilder.CreateCylinder(`tibEnHrn_${uid}_${s}`, { diameterTop: 0.025, diameterBottom: 0.16, height: 0.62, tessellation: 6 }, scene),
      enragedFormNode,
      moltenArmor,
      meshes,
    );
    bigHorn.position.set(s * 0.42, 2.38, 0.22);
    bigHorn.rotation.z = -s * 0.56;
    bigHorn.rotation.x = 0.2;

    const hornFlameTip = addMesh(
      MeshBuilder.CreateCylinder(`tibEnHrnF_${uid}_${s}`, { diameterTop: 0.01, diameterBottom: 0.1, height: 0.26, tessellation: 5 }, scene),
      enragedFormNode,
      crimsonEmber,
      meshes,
    );
    hornFlameTip.position.set(s * 0.6, 2.6, 0.26);
    hornFlameTip.rotation.z = -s * 0.66;

    // Armored Volcanic Spiked Shoulder Pauldrons
    const pauldron = addMesh(
      MeshBuilder.CreateSphere(`tibEnSh_${uid}_${s}`, { diameterX: 0.56, diameterY: 0.46, diameterZ: 0.52, segments: 10 }, scene),
      enragedFormNode,
      moltenArmor,
      meshes,
    );
    pauldron.position.set(s * 0.84, 1.6, 0.04);

    for (let k = 0; k < 2; k++) {
      const shSpike = addMesh(
        MeshBuilder.CreateCylinder(`tibEnSp_${uid}_${s}_${k}`, { diameterTop: 0.018, diameterBottom: 0.12, height: 0.36, tessellation: 5 }, scene),
        enragedFormNode,
        k === 0 ? crimsonEmber : crimsonCore,
        meshes,
      );
      shSpike.position.set(s * (0.96 + k * 0.1), 1.84 - k * 0.14, 0.06 - k * 0.12);
      shSpike.rotation.z = -s * (0.5 + k * 0.32);
    }

    // Crimson Magma Claw Gauntlets
    for (let c = -1; c <= 1; c++) {
      const megaClaw = addMesh(
        MeshBuilder.CreateCylinder(`tibEnClw_${uid}_${s}_${c}`, { diameterTop: 0.01, diameterBottom: 0.085, height: 0.46, tessellation: 5 }, scene),
        enragedFormNode,
        crimsonCore,
        meshes,
      );
      megaClaw.position.set(s * 0.84 + c * 0.12, 0.52, 0.4);
      megaClaw.rotation.x = 0.62;
    }
  }

  // 2. Dorsal Obsidian-Crimson Spines down the bear's back
  for (let i = 0; i < 4; i++) {
    const dorsal = addMesh(
      MeshBuilder.CreateCylinder(`tibEnDor_${uid}_${i}`, { diameterTop: 0.018, diameterBottom: 0.18, height: 0.46 - i * 0.05, tessellation: 5 }, scene),
      enragedFormNode,
      i % 2 === 0 ? moltenArmor : crimsonEmber,
      meshes,
    );
    dorsal.position.set(0, 1.84 - i * 0.22, -0.5 - i * 0.1);
    dorsal.rotation.x = -0.62 - i * 0.1;
  }

  // 3. Subtle Dark-Crimson Ember Aura Ring behind shoulders (replaces oversized bright-gold torus!)
  const infernoHalo = addMesh(
    MeshBuilder.CreateTorus(`tibEnHalo_${uid}`, { diameter: 1.56, thickness: 0.055, tessellation: 22 }, scene),
    enragedFormNode,
    crimsonEmber,
    meshes,
  );
  infernoHalo.position.set(0, 1.64, -0.54);
  infernoHalo.rotation.x = Math.PI * 0.5;
  enragedFormNode.setEnabled(false);

  return {
    bodyGroup,
    headNode,
    jawNode,
    leftLimb,
    rightLimb,
    enragedFormNode,
    headHeight: 2.5,
    muzzleOffset: new Vector3(0, 1.4, 0.92),
    baseHoverY: 0,
    defaultScale: 1.0,
    label: '烈焰巨熊 · 提伯斯',
  };
}

/**
 * 3. Agile Voidling (虚空灵虫 — 形态一唯一技能召唤物!)
 * Authentic LoL/TFT Voidling: sleek insectoid void carapace, segmented abdomen, glowing multi-eyes, scythe mandibles & 6 insect legs!
 */
function buildVoidling(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): SummonRig {
  const shell = makePbr(scene, `vlShell_${uid}`, '#2d1259', 0.52, 0.3, '#8f38ff', 0.26);
  const carapace = makePbr(scene, `vlCap_${uid}`, '#522096', 0.45, 0.34, '#c05cff', 0.28);
  const glow = makeGlow(scene, `vlGlow_${uid}`, '#eb68ff');
  mats.push(shell, carapace, glow);

  const bodyGroup = new TransformNode(`vlBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Armored insectoid thorax + tapered segmented abdomen
  const thorax = addMesh(MeshBuilder.CreateSphere(`vlTh_${uid}`, { diameterX: 0.62, diameterY: 0.44, diameterZ: 0.78, segments: 10 }, scene), bodyGroup, shell, meshes);
  thorax.position.set(0, 0.56, 0.08);

  const abd = addMesh(MeshBuilder.CreateSphere(`vlAbd_${uid}`, { diameterX: 0.48, diameterY: 0.36, diameterZ: 0.66, segments: 8 }, scene), bodyGroup, carapace, meshes);
  abd.position.set(0, 0.62, -0.44);
  abd.rotation.x = 0.25;

  // Dorsal chitin ridge spines
  for (let i = 0; i < 3; i++) {
    const sp = addMesh(MeshBuilder.CreateCylinder(`vlSp_${uid}_${i}`, { diameterTop: 0.015, diameterBottom: 0.11, height: 0.28, tessellation: 5 }, scene), bodyGroup, glow, meshes);
    sp.position.set(0, 0.84 - i * 0.04, 0.22 - i * 0.28);
    sp.rotation.x = -0.4;
  }

  // Multi-eye predatory cluster
  for (const [ex, ey, ez] of [[0, 0.64, 0.48], [-0.15, 0.6, 0.42], [0.15, 0.6, 0.42]]) {
    const eye = addMesh(MeshBuilder.CreateSphere(`vlEye_${uid}_${ex}`, { diameter: 0.13, segments: 6 }, scene), bodyGroup, glow, meshes);
    eye.position.set(ex, ey, ez);
  }

  // Scythe-like front mandibles
  const leftLimb = new TransformNode(`vlPincL_${uid}`, scene);
  leftLimb.parent = bodyGroup;
  leftLimb.position.set(-0.32, 0.52, 0.38);
  const lp = addMesh(MeshBuilder.CreateCylinder(`vlPL_${uid}`, { diameterTop: 0.02, diameterBottom: 0.13, height: 0.62, tessellation: 5 }, scene), leftLimb, glow, meshes);
  lp.rotation.set(Math.PI * 0.44, 0, -0.25);
  lp.position.set(-0.04, -0.02, 0.26);

  const rightLimb = new TransformNode(`vlPincR_${uid}`, scene);
  rightLimb.parent = bodyGroup;
  rightLimb.position.set(0.32, 0.52, 0.38);
  const rp = addMesh(MeshBuilder.CreateCylinder(`vlPR_${uid}`, { diameterTop: 0.02, diameterBottom: 0.13, height: 0.62, tessellation: 5 }, scene), rightLimb, glow, meshes);
  rp.rotation.set(Math.PI * 0.44, 0, 0.25);
  rp.position.set(0.04, -0.02, 0.26);

  // 6 articulated insect legs
  for (const s of [-1, 1]) {
    for (const zOff of [-0.36, -0.06, 0.22]) {
      const leg = addMesh(MeshBuilder.CreateCylinder(`vlLg_${uid}_${s}_${zOff}`, { diameterTop: 0.09, diameterBottom: 0.03, height: 0.56, tessellation: 5 }, scene), bodyGroup, shell, meshes);
      leg.position.set(s * 0.44, 0.28, zOff);
      leg.rotation.z = s * 0.52;
    }
  }

  return {
    bodyGroup,
    leftLimb,
    rightLimb,
    headHeight: 1.25,
    muzzleOffset: new Vector3(0, 0.6, 0.62),
    baseHoverY: 0.05,
    defaultScale: 0.9,
    label: '虚空灵虫',
  };
}

/**
 * 4. Azir's Shuriman Golden Sand Soldier (恕瑞玛黄金沙兵 — 形态一唯一技能召唤物!)
 * Authentic LoL/TFT Sand Soldier: swirling golden sand base, Shuriman falcon-crest helm, Sun-Disc tower shield & halberd spear!
 */
function buildSandSoldier(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): SummonRig {
  const sandGold = makePbr(scene, `ssGold_${uid}`, '#ebb83c', 0.8, 0.26, '#ffca42', 0.26);
  const shurimaTeal = makePbr(scene, `ssTeal_${uid}`, '#1c6d78', 0.55, 0.35, '#28d8e8', 0.2);
  const sandAura = makeGlow(scene, `ssAura_${uid}`, '#ffe885', 0.88);
  mats.push(sandGold, shurimaTeal, sandAura);

  const bodyGroup = new TransformNode(`ssBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Swirling golden sand vortex pedestal (no legs — rises from Shuriman sand!)
  const sandBase = addMesh(MeshBuilder.CreateCylinder(`ssBase_${uid}`, { diameterTop: 0.42, diameterBottom: 0.92, height: 0.42, tessellation: 12 }, scene), bodyGroup, sandAura, meshes);
  sandBase.position.y = 0.22;

  const torso = addMesh(MeshBuilder.CreateCylinder(`ssTorso_${uid}`, { diameterTop: 0.66, diameterBottom: 0.4, height: 1.12, tessellation: 8 }, scene), bodyGroup, sandGold, meshes);
  torso.position.y = 0.94;

  // Shuriman pauldrons & breastplate sash
  const sash = addMesh(MeshBuilder.CreateBox(`ssSash_${uid}`, { width: 0.24, height: 0.92, depth: 0.52 }, scene), bodyGroup, shurimaTeal, meshes);
  sash.position.set(0, 0.92, 0.06);
  for (const s of [-1, 1]) {
    const pld = addMesh(MeshBuilder.CreateSphere(`ssPld_${uid}_${s}`, { diameterX: 0.38, diameterY: 0.28, diameterZ: 0.36, segments: 8 }, scene), bodyGroup, sandGold, meshes);
    pld.position.set(s * 0.44, 1.38, 0);
  }

  // Iconic Egyptian/Shuriman tall Falcon-Crest Helm
  const headNode = new TransformNode(`ssHead_${uid}`, scene);
  headNode.parent = bodyGroup;
  headNode.position.set(0, 1.66, 0);
  addMesh(MeshBuilder.CreateCylinder(`ssHelm_${uid}`, { diameterTop: 0.16, diameterBottom: 0.46, height: 0.58, tessellation: 6 }, scene), headNode, sandGold, meshes).position.y = 0.14;
  const crest = addMesh(MeshBuilder.CreateBox(`ssCrest_${uid}`, { width: 0.08, height: 0.46, depth: 0.44 }, scene), headNode, shurimaTeal, meshes);
  crest.position.set(0, 0.44, -0.04);
  const visor = addMesh(MeshBuilder.CreateBox(`ssVis_${uid}`, { width: 0.32, height: 0.1, depth: 0.14 }, scene), headNode, sandAura, meshes);
  visor.position.set(0, 0.08, 0.2);

  // Long Shuriman Halberd / Spear
  const rightLimb = new TransformNode(`ssSpear_${uid}`, scene);
  rightLimb.parent = bodyGroup;
  rightLimb.position.set(0.46, 1.16, 0.12);
  const shaft = addMesh(MeshBuilder.CreateCylinder(`ssSh_${uid}`, { diameter: 0.08, height: 2.35, tessellation: 8 }, scene), rightLimb, sandGold, meshes);
  shaft.rotation.x = Math.PI * 0.42;
  shaft.position.z = 0.52;
  const spearTip = addMesh(MeshBuilder.CreateCylinder(`ssTip_${uid}`, { diameterTop: 0.01, diameterBottom: 0.24, height: 0.56, tessellation: 4 }, scene), rightLimb, sandAura, meshes);
  spearTip.rotation.x = Math.PI * 0.42;
  spearTip.position.set(0, 0.28, 1.68);

  // Shuriman Sun-Disc Tower Shield
  const leftLimb = new TransformNode(`ssShield_${uid}`, scene);
  leftLimb.parent = bodyGroup;
  leftLimb.position.set(-0.5, 1.02, 0.3);
  addMesh(MeshBuilder.CreateBox(`ssShd_${uid}`, { width: 0.14, height: 1.05, depth: 0.68 }, scene), leftLimb, sandGold, meshes);
  const sunDisc = addMesh(MeshBuilder.CreateTorus(`ssSun_${uid}`, { diameter: 0.42, thickness: 0.06, tessellation: 14 }, scene), leftLimb, sandAura, meshes);
  sunDisc.rotation.z = Math.PI * 0.5;
  sunDisc.position.set(-0.08, 0.05, 0);

  return {
    bodyGroup,
    headNode,
    leftLimb,
    rightLimb,
    headHeight: 2.25,
    muzzleOffset: new Vector3(0.42, 1.15, 1.25),
    baseHoverY: 0.06,
    defaultScale: 0.94,
    label: '恕瑞玛黄金沙兵',
  };
}

/**
 * 5. Void Boss Tier 1 (2 Void): Void Remora (虚空巨虫 · 虚空鱼 — 形态三 1阶进化魔王!)
 * Authentic TFT Set 9 Void Remora: predatory manta-like void glider with barbed wing-fins, segmented armor & snapping pincers!
 */
function buildVoidRemora(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): SummonRig {
  const chitin = makePbr(scene, `vrCh_${uid}`, '#2b1057', 0.58, 0.28, '#7e30e0', 0.26);
  const spine = makePbr(scene, `vrSp_${uid}`, '#6c2cc2', 0.52, 0.3, '#c85eff', 0.34);
  const eyeGlow = makeGlow(scene, `vrEye_${uid}`, '#ff4ce8');
  mats.push(chitin, spine, eyeGlow);

  const bodyGroup = new TransformNode(`vrBody_${uid}`, scene);
  bodyGroup.parent = parent;

  const hull = addMesh(MeshBuilder.CreateSphere(`vrHull_${uid}`, { diameterX: 1.18, diameterY: 0.66, diameterZ: 1.56, segments: 12 }, scene), bodyGroup, chitin, meshes);
  hull.position.set(0, 0.88, 0);

  for (let i = 0; i < 4; i++) {
    const fin = addMesh(MeshBuilder.CreateCylinder(`vrFin_${uid}_${i}`, { diameterTop: 0.02, diameterBottom: 0.2, height: 0.58 - i * 0.07, tessellation: 5 }, scene), bodyGroup, spine, meshes);
    fin.position.set(0, 1.36 - i * 0.05, 0.42 - i * 0.32);
    fin.rotation.x = -0.38;
  }

  for (const s of [-1, 1]) {
    const eye = addMesh(MeshBuilder.CreateSphere(`vrEy_${uid}_${s}`, { diameter: 0.2, segments: 8 }, scene), bodyGroup, eyeGlow, meshes);
    eye.position.set(s * 0.34, 0.96, 0.72);
    // Swept manta-blade side fins
    const wingFin = addMesh(MeshBuilder.CreateBox(`vrWf_${uid}_${s}`, { width: 1.08, height: 0.12, depth: 0.62 }, scene), bodyGroup, spine, meshes);
    wingFin.position.set(s * 0.92, 0.86, 0.02);
    wingFin.rotation.set(0.08, -s * 0.24, -s * 0.18);
  }

  const leftLimb = new TransformNode(`vrClawL_${uid}`, scene);
  leftLimb.parent = bodyGroup;
  leftLimb.position.set(-0.56, 0.72, 0.68);
  const lc = addMesh(MeshBuilder.CreateCylinder(`vrCL_${uid}`, { diameterTop: 0.025, diameterBottom: 0.22, height: 0.86, tessellation: 6 }, scene), leftLimb, eyeGlow, meshes);
  lc.rotation.set(Math.PI * 0.45, 0, -0.2);
  lc.position.z = 0.36;

  const rightLimb = new TransformNode(`vrClawR_${uid}`, scene);
  rightLimb.parent = bodyGroup;
  rightLimb.position.set(0.56, 0.72, 0.68);
  const rc = addMesh(MeshBuilder.CreateCylinder(`vrCR_${uid}`, { diameterTop: 0.025, diameterBottom: 0.22, height: 0.86, tessellation: 6 }, scene), rightLimb, eyeGlow, meshes);
  rc.rotation.set(Math.PI * 0.45, 0, 0.2);
  rc.position.z = 0.36;

  const tailNode = new TransformNode(`vrTail_${uid}`, scene);
  tailNode.parent = bodyGroup;
  tailNode.position.set(0, 0.84, -0.82);
  for (let t = 0; t < 3; t++) {
    const seg = addMesh(MeshBuilder.CreateCylinder(`vrTl_${uid}_${t}`, { diameterTop: 0.16 - t * 0.04, diameterBottom: 0.24 - t * 0.05, height: 0.42, tessellation: 6 }, scene), tailNode, spine, meshes);
    seg.rotation.x = Math.PI * 0.5;
    seg.position.set(0, -t * 0.04, -0.22 - t * 0.34);
  }

  return {
    bodyGroup,
    leftLimb,
    rightLimb,
    tailNode,
    headHeight: 1.95,
    muzzleOffset: new Vector3(0, 0.95, 1.1),
    baseHoverY: 0.18,
    defaultScale: 1.15,
    label: '虚空魔王·1阶【虚空巨虫】',
  };
}

/**
 * 6. Void Boss Tier 2 (3 Void): Rift Herald (峡谷先锋 · 虚空巨甲兽 — 形态三 2阶进化魔王!)
 * Authentic LoL/TFT Shelly (Rift Herald): hunched beetle-crab juggernaut with iconic glowing Eye of the Herald on its back!
 */
function buildRiftHerald(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): SummonRig {
  // 4-Void Summon: Soaring Winged Rift Elemental Drake (有双翼的峡谷元素小龙!)
  const drakeScale = makePbr(scene, `rdSc_${uid}`, '#311b63', 0.52, 0.34, '#7a3cff', 0.24);
  const bellyGold = makePbr(scene, `rdBl_${uid}`, '#946133', 0.42, 0.44, '#ffae42', 0.26);
  const wingMembrane = makePbr(scene, `rdWm_${uid}`, '#5e24b5', 0.25, 0.5, '#c45cff', 0.38);
  const eyeFire = makeGlow(scene, `rdEy_${uid}`, '#ffd54f');
  const coreGlow = makeGlow(scene, `rdCg_${uid}`, '#ff8c38');
  mats.push(drakeScale, bellyGold, wingMembrane, eyeFire, coreGlow);

  const bodyGroup = new TransformNode(`rdBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Sleek muscular dragon torso + glowing elemental chest core
  const torso = addMesh(
    MeshBuilder.CreateSphere(`rdTor_${uid}`, { diameterX: 1.05, diameterY: 0.88, diameterZ: 1.68, segments: 12 }, scene),
    bodyGroup,
    drakeScale,
    meshes,
  );
  torso.position.set(0, 1.35, 0);
  const chestCore = addMesh(
    MeshBuilder.CreateSphere(`rdCore_${uid}`, { diameterX: 0.62, diameterY: 0.56, diameterZ: 0.72, segments: 10 }, scene),
    bodyGroup,
    coreGlow,
    meshes,
  );
  chestCore.position.set(0, 1.24, 0.48);

  // Arched dragon neck + horned snout + glowing eyes
  const headNode = new TransformNode(`rdHead_${uid}`, scene);
  headNode.parent = bodyGroup;
  headNode.position.set(0, 1.85, 0.92);
  const neck = addMesh(
    MeshBuilder.CreateCylinder(`rdNk_${uid}`, { diameterTop: 0.34, diameterBottom: 0.52, height: 0.88, tessellation: 8 }, scene),
    bodyGroup,
    drakeScale,
    meshes,
  );
  neck.position.set(0, 1.62, 0.64);
  neck.rotation.x = 0.52;
  addMesh(MeshBuilder.CreateBox(`rdSnout_${uid}`, { width: 0.48, height: 0.38, depth: 0.82 }, scene), headNode, drakeScale, meshes).position.set(0, 0, 0.24);
  addMesh(MeshBuilder.CreateBox(`rdJaw_${uid}`, { width: 0.36, height: 0.16, depth: 0.64 }, scene), headNode, bellyGold, meshes).position.set(0, -0.2, 0.22);
  for (const s of [-1, 1]) {
    const horn = addMesh(
      MeshBuilder.CreateCylinder(`rdHrn_${uid}_${s}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.68, tessellation: 6 }, scene),
      headNode,
      bellyGold,
      meshes,
    );
    horn.position.set(s * 0.22, 0.28, -0.18);
    horn.rotation.x = -0.82;
    horn.rotation.z = -s * 0.24;
    addMesh(MeshBuilder.CreateSphere(`rdEye_${uid}_${s}`, { diameter: 0.13, segments: 6 }, scene), headNode, eyeFire, meshes).position.set(s * 0.2, 0.08, 0.42);
  }

  // Twin Wide-Spread Articulated Dragon Wings (animated via leftLimb / rightLimb!)
  const leftLimb = new TransformNode(`rdWingL_${uid}`, scene);
  leftLimb.parent = bodyGroup;
  leftLimb.position.set(-0.46, 1.56, 0.12);
  const rightLimb = new TransformNode(`rdWingR_${uid}`, scene);
  rightLimb.parent = bodyGroup;
  rightLimb.position.set(0.46, 1.56, 0.12);
  for (const [side, pivot] of [
    [-1, leftLimb],
    [1, rightLimb],
  ] as const) {
    // Wing bone spar
    const spar = addMesh(
      MeshBuilder.CreateCylinder(`rdSp_${uid}_${side}`, { diameterTop: 0.07, diameterBottom: 0.14, height: 1.95, tessellation: 6 }, scene),
      pivot,
      bellyGold,
      meshes,
    );
    spar.position.set(side * 0.92, 0.36, -0.12);
    spar.rotation.z = -side * 1.18;
    // Inner & outer translucent glowing dragon wing membranes
    const memInner = addMesh(
      MeshBuilder.CreateBox(`rdMi_${uid}_${side}`, { width: 1.35, height: 0.05, depth: 1.15 }, scene),
      pivot,
      wingMembrane,
      meshes,
    );
    memInner.position.set(side * 0.72, 0.22, -0.26);
    memInner.rotation.z = side * 0.26;
    const memOuter = addMesh(
      MeshBuilder.CreateBox(`rdMo_${uid}_${side}`, { width: 1.18, height: 0.04, depth: 0.88 }, scene),
      pivot,
      wingMembrane,
      meshes,
    );
    memOuter.position.set(side * 1.62, 0.42, -0.34);
    memOuter.rotation.z = side * 0.14;
    memOuter.rotation.y = -side * 0.22;
  }

  // Sweeping dragon tail + glowing dorsal fins
  const tailSeg1 = addMesh(
    MeshBuilder.CreateCylinder(`rdTl1_${uid}`, { diameterTop: 0.2, diameterBottom: 0.44, height: 1.15, tessellation: 8 }, scene),
    bodyGroup,
    drakeScale,
    meshes,
  );
  tailSeg1.position.set(0, 1.18, -1.16);
  tailSeg1.rotation.x = -1.25;
  const tailTip = addMesh(
    MeshBuilder.CreateCylinder(`rdTl2_${uid}`, { diameterTop: 0.03, diameterBottom: 0.22, height: 0.92, tessellation: 6 }, scene),
    bodyGroup,
    coreGlow,
    meshes,
  );
  tailTip.position.set(0, 1.02, -1.96);
  tailTip.rotation.x = -1.42;

  // Tucked airborne dragon talons
  for (const s of [-1, 1]) {
    const leg = addMesh(
      MeshBuilder.CreateCylinder(`rdLg_${uid}_${s}`, { diameterTop: 0.22, diameterBottom: 0.12, height: 0.65, tessellation: 6 }, scene),
      bodyGroup,
      bellyGold,
      meshes,
    );
    leg.position.set(s * 0.48, 0.82, -0.22);
    leg.rotation.x = -0.35;
  }

  return {
    bodyGroup,
    headNode,
    leftLimb,
    rightLimb,
    headHeight: 2.55,
    muzzleOffset: new Vector3(0, 1.78, 1.48),
    baseHoverY: 0.48,
    defaultScale: 1.26,
    label: '虚空翼龙·4虚空【裂隙元素小龙】',
  };
}

/**
 * 7. Void Boss Tier 3 (4/6/8 Void): Supreme Baron Nashor (至尊魔王 · 纳什男爵 — 形态三终极进化魔王!)
 * Authentic LoL / TFT Baron Nashor:
 * - ZERO floating/orbiting spheres or shards!
 * - Erupts from a glowing Void Fissure crater on the ground
 * - Towering S-curved serpentine armored void-worm torso with ribbed chitin plates, glowing venom seams & dorsal spines
 * - Iconic Three-Headed Silhouette: colossal main hooded horned head with articulated fanged jaw & 6 glowing acid-green eyes,
 *   flanked by twin curved-neck lesser serpent heads!
 */
function buildSupremeVoidBaron(
  scene: Scene,
  uid: string,
  parent: TransformNode,
  mats: (PBRMaterial | StandardMaterial)[],
  meshes: Mesh[],
): SummonRig {
  const darkChitin = makePbr(scene, `vbDark_${uid}`, '#1e0b3b', 0.62, 0.3, '#6e24cf', 0.24);
  const armorPlate = makePbr(scene, `vbArm_${uid}`, '#3f197a', 0.58, 0.32, '#9c42ff', 0.28);
  const bellyMembrane = makePbr(scene, `vbBel_${uid}`, '#4b246e', 0.22, 0.65, '#86ff38', 0.22);
  const hornBone = makePbr(scene, `vbHrn_${uid}`, '#cfc0e6', 0.4, 0.42, '#a864ff', 0.15);
  const acidNeon = makeGlow(scene, `vbAcid_${uid}`, '#a8ff2e');
  const voidFissure = makeGlow(scene, `vbFis_${uid}`, '#b83dff', 0.85);
  mats.push(darkChitin, armorPlate, bellyMembrane, hornBone, acidNeon, voidFissure);

  const bodyGroup = new TransformNode(`vbBody_${uid}`, scene);
  bodyGroup.parent = parent;

  // Ground Void Fissure Crater where Baron Nashor erupts from the rift
  const craterRim = addMesh(
    MeshBuilder.CreateTorus(`vbCrater_${uid}`, { diameter: 2.15, thickness: 0.28, tessellation: 18 }, scene),
    bodyGroup,
    darkChitin,
    meshes,
  );
  craterRim.position.set(0, 0.12, -0.1);
  const craterGlow = addMesh(
    MeshBuilder.CreateCylinder(`vbCraterG_${uid}`, { diameter: 1.85, height: 0.08, tessellation: 16 }, scene),
    bodyGroup,
    voidFissure,
    meshes,
  );
  craterGlow.position.set(0, 0.06, -0.1);

  // Towering S-curved serpentine armored worm torso (6 organic tapered segments + ribbed plates + dorsal spines!)
  const segCount = 6;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1); // 0 bottom -> 1 neck
    const y = 0.38 + i * 0.44;
    const z = -0.28 + Math.sin(t * Math.PI * 1.15) * 0.36;
    const diam = 1.24 - t * 0.34;

    const seg = addMesh(
      MeshBuilder.CreateSphere(`vbSeg_${uid}_${i}`, {
        diameterX: diam * 1.06,
        diameterY: 0.64,
        diameterZ: diam * 1.02,
        segments: 12,
      }, scene),
      bodyGroup,
      i % 2 === 0 ? darkChitin : armorPlate,
      meshes,
    );
    seg.position.set(0, y, z);

    // Ribbed ventral armor ridge facing forward (classic Baron Nashor segmented chest!)
    const rib = addMesh(
      MeshBuilder.CreateBox(`vbRib_${uid}_${i}`, { width: diam * 0.72, height: 0.16, depth: 0.24 }, scene),
      bodyGroup,
      bellyMembrane,
      meshes,
    );
    rib.position.set(0, y, z + diam * 0.46);

    // Swept dorsal spine protruding backward along Baron's spine
    const dorsal = addMesh(
      MeshBuilder.CreateCylinder(`vbDors_${uid}_${i}`, {
        diameterTop: 0.02,
        diameterBottom: 0.22 - t * 0.06,
        height: 0.58 + (i === 2 || i === 3 ? 0.22 : 0),
        tessellation: 5,
      }, scene),
      bodyGroup,
      i % 2 === 0 ? armorPlate : acidNeon,
      meshes,
    );
    dorsal.position.set(0, y + 0.08, z - diam * 0.56);
    dorsal.rotation.x = -Math.PI * 0.36;
  }

  // Iconic Hooded Crest / Frill Collar behind Baron's main head
  for (const s of [-1, 1]) {
    const frill = addMesh(
      MeshBuilder.CreateBox(`vbFrill_${uid}_${s}`, { width: 0.56, height: 0.96, depth: 0.18 }, scene),
      bodyGroup,
      armorPlate,
      meshes,
    );
    frill.position.set(s * 0.72, 2.52, -0.18);
    frill.rotation.set(0.18, s * 0.42, -s * 0.26);
  }

  // Central Supreme Baron Nashor Head + Sweeping Horns + 6 Glowing Acid-Green Eyes + Articulated Fanged Jaw!
  const headNode = new TransformNode(`vbHead_${uid}`, scene);
  headNode.parent = bodyGroup;
  headNode.position.set(0, 2.86, 0.22);

  const cranium = addMesh(
    MeshBuilder.CreateSphere(`vbSkull_${uid}`, { diameterX: 1.08, diameterY: 0.74, diameterZ: 1.24, segments: 12 }, scene),
    headNode,
    darkChitin,
    meshes,
  );
  cranium.position.set(0, 0.1, 0.14);

  const browPlate = addMesh(
    MeshBuilder.CreateBox(`vbBrow_${uid}`, { width: 0.96, height: 0.24, depth: 0.88 }, scene),
    headNode,
    armorPlate,
    meshes,
  );
  browPlate.position.set(0, 0.34, 0.22);
  browPlate.rotation.x = 0.18;

  // Twin sweeping backwards crown horns + central nasal horn
  for (const s of [-1, 1]) {
    const horn = addMesh(
      MeshBuilder.CreateCylinder(`vbHrn_${uid}_${s}`, { diameterTop: 0.03, diameterBottom: 0.22, height: 1.05, tessellation: 6 }, scene),
      headNode,
      hornBone,
      meshes,
    );
    horn.position.set(s * 0.46, 0.62, -0.18);
    horn.rotation.set(-0.52, 0, -s * 0.38);
  }
  const midHorn = addMesh(
    MeshBuilder.CreateCylinder(`vbMidHrn_${uid}`, { diameterTop: 0.025, diameterBottom: 0.18, height: 0.72, tessellation: 6 }, scene),
    headNode,
    armorPlate,
    meshes,
  );
  midHorn.position.set(0, 0.56, 0.32);
  midHorn.rotation.x = 0.32;

  // 6 iconic Baron Nashor glowing acid-green eyes in V-cluster
  const eyeCoords: Array<[number, number, number]> = [
    [-0.22, 0.18, 0.68],
    [0.22, 0.18, 0.68],
    [-0.36, 0.08, 0.56],
    [0.36, 0.08, 0.56],
    [-0.14, 0.02, 0.74],
    [0.14, 0.02, 0.74],
  ];
  eyeCoords.forEach(([ex, ey, ez], idx) => {
    const eye = addMesh(MeshBuilder.CreateSphere(`vbEy_${uid}_${idx}`, { diameter: 0.14, segments: 8 }, scene), headNode, acidNeon, meshes);
    eye.position.set(ex, ey, ez);
  });

  // Articulated lower jaw with glowing venom maw & fangs
  const jawNode = new TransformNode(`vbJaw_${uid}`, scene);
  jawNode.parent = headNode;
  jawNode.position.set(0, -0.18, 0.16);
  const lowerJaw = addMesh(
    MeshBuilder.CreateBox(`vbJawM_${uid}`, { width: 0.76, height: 0.22, depth: 0.92 }, scene),
    jawNode,
    darkChitin,
    meshes,
  );
  lowerJaw.position.set(0, -0.06, 0.36);
  const venomMaw = addMesh(
    MeshBuilder.CreateBox(`vbMaw_${uid}`, { width: 0.56, height: 0.1, depth: 0.64 }, scene),
    jawNode,
    acidNeon,
    meshes,
  );
  venomMaw.position.set(0, 0.06, 0.34);
  for (const s of [-1, 1]) {
    for (const zf of [0.56, 0.74]) {
      const fang = addMesh(
        MeshBuilder.CreateCylinder(`vbFng_${uid}_${s}_${zf}`, { diameterTop: 0.01, diameterBottom: 0.08, height: 0.24, tessellation: 4 }, scene),
        jawNode,
        hornBone,
        meshes,
      );
      fang.position.set(s * 0.28, 0.12, zf);
    }
  }

  // Twin Flanking Lesser Serpent Heads on muscular curved necks (Iconic 3-Headed Baron Nashor!)
  const leftLimb = new TransformNode(`vbSideL_${uid}`, scene);
  leftLimb.parent = bodyGroup;
  leftLimb.position.set(-0.62, 1.88, 0.04);
  const lNeck = addMesh(MeshBuilder.CreateCylinder(`vbLN_${uid}`, { diameterTop: 0.28, diameterBottom: 0.4, height: 0.88, tessellation: 8 }, scene), leftLimb, armorPlate, meshes);
  lNeck.position.set(-0.28, 0.16, 0.26);
  lNeck.rotation.set(0.68, -0.35, 0.58);
  const lSkull = addMesh(MeshBuilder.CreateSphere(`vbSLH_${uid}`, { diameterX: 0.52, diameterY: 0.42, diameterZ: 0.68, segments: 10 }, scene), leftLimb, darkChitin, meshes);
  lSkull.position.set(-0.56, 0.34, 0.58);
  addMesh(MeshBuilder.CreateSphere(`vbSLE1_${uid}`, { diameter: 0.12, segments: 6 }, scene), leftLimb, acidNeon, meshes).position.set(-0.66, 0.4, 0.88);
  addMesh(MeshBuilder.CreateSphere(`vbSLE2_${uid}`, { diameter: 0.12, segments: 6 }, scene), leftLimb, acidNeon, meshes).position.set(-0.46, 0.4, 0.88);
  const lPin = addMesh(MeshBuilder.CreateCylinder(`vbLPin_${uid}`, { diameterTop: 0.015, diameterBottom: 0.14, height: 0.46, tessellation: 5 }, scene), leftLimb, hornBone, meshes);
  lPin.position.set(-0.56, 0.18, 0.94);
  lPin.rotation.x = Math.PI * 0.48;

  const rightLimb = new TransformNode(`vbSideR_${uid}`, scene);
  rightLimb.parent = bodyGroup;
  rightLimb.position.set(0.62, 1.88, 0.04);
  const rNeck = addMesh(MeshBuilder.CreateCylinder(`vbRN_${uid}`, { diameterTop: 0.28, diameterBottom: 0.4, height: 0.88, tessellation: 8 }, scene), rightLimb, armorPlate, meshes);
  rNeck.position.set(0.28, 0.16, 0.26);
  rNeck.rotation.set(0.68, 0.35, -0.58);
  const rSkull = addMesh(MeshBuilder.CreateSphere(`vbSRH_${uid}`, { diameterX: 0.52, diameterY: 0.42, diameterZ: 0.68, segments: 10 }, scene), rightLimb, darkChitin, meshes);
  rSkull.position.set(0.56, 0.34, 0.58);
  addMesh(MeshBuilder.CreateSphere(`vbSRE1_${uid}`, { diameter: 0.12, segments: 6 }, scene), rightLimb, acidNeon, meshes).position.set(0.66, 0.4, 0.88);
  addMesh(MeshBuilder.CreateSphere(`vbSRE2_${uid}`, { diameter: 0.12, segments: 6 }, scene), rightLimb, acidNeon, meshes).position.set(0.46, 0.4, 0.88);
  const rPin = addMesh(MeshBuilder.CreateCylinder(`vbRPin_${uid}`, { diameterTop: 0.015, diameterBottom: 0.14, height: 0.46, tessellation: 5 }, scene), rightLimb, hornBone, meshes);
  rPin.position.set(0.56, 0.18, 0.94);
  rPin.rotation.x = Math.PI * 0.48;

  return {
    bodyGroup,
    headNode,
    jawNode,
    leftLimb,
    rightLimb,
    headHeight: 3.75,
    muzzleOffset: new Vector3(0, 2.7, 1.3),
    baseHoverY: 0,
    defaultScale: 1.42,
    label: '虚空魔王·3阶【至尊纳什男爵】',
  };
}

export function createSummonView(
  scene: Scene,
  modelKey: SummonModelKind,
  uid: string,
  team: Team,
  shadowGenerator: ShadowGenerator,
): LoadedCharacterView {
  const root = new TransformNode(`summonRoot_${uid}`, scene);
  const modelRoot = new TransformNode(`summonModel_${uid}`, scene);
  modelRoot.parent = root;

  const mats: (PBRMaterial | StandardMaterial)[] = [];
  const meshes: Mesh[] = [];

  let rig: SummonRig;
  switch (modelKey) {
    case 'summon_thex':
      rig = buildHextechTHex(scene, uid, modelRoot, mats, meshes);
      break;
    case 'summon_tibbers':
      rig = buildTibbersBear(scene, uid, modelRoot, mats, meshes);
      break;
    case 'summon_voidling':
      rig = buildVoidling(scene, uid, modelRoot, mats, meshes);
      break;
    case 'summon_sand_soldier':
      rig = buildSandSoldier(scene, uid, modelRoot, mats, meshes);
      break;
    case 'summon_void_remora':
      rig = buildVoidRemora(scene, uid, modelRoot, mats, meshes);
      break;
    case 'summon_rift_herald':
      rig = buildRiftHerald(scene, uid, modelRoot, mats, meshes);
      break;
    case 'summon_void_baron':
    default:
      rig = buildSupremeVoidBaron(scene, uid, modelRoot, mats, meshes);
      break;
  }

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

  // Distinct radiant team + summon rune ring
  const ringHex =
    team === 'enemy'
      ? '#ff5268'
      : modelKey === 'summon_thex'
        ? '#ffd85c'
        : modelKey.startsWith('summon_void') || modelKey === 'summon_rift_herald'
          ? '#d65cff'
          : '#4ce6ff';
  const ringTex = createRuneRingTexture(scene, ringHex);
  const ringMat = new StandardMaterial(`sumRingMat_${uid}`, scene);
  ringMat.diffuseTexture = ringTex;
  ringMat.emissiveTexture = ringTex;
  ringMat.opacityTexture = ringTex;
  ringMat.emissiveColor = Color3.FromHexString(ringHex);
  ringMat.disableLighting = true;
  ringMat.backFaceCulling = false;

  const groundRing = MeshBuilder.CreateGround(`sumRing_${uid}`, { width: 1.65, height: 1.65 }, scene);
  groundRing.position.y = 0.06;
  groundRing.material = ringMat;
  groundRing.parent = root;
  groundRing.isVisible = false;
  groundRing.isPickable = false;

  const stunMat = new StandardMaterial(`sumStunMat_${uid}`, scene);
  stunMat.emissiveColor = new Color3(1, 0.88, 0.25);
  stunMat.disableLighting = true;
  const stunRing = MeshBuilder.CreateTorus(`sumStun_${uid}`, { diameter: 0.85, thickness: 0.06, tessellation: 14 }, scene);
  stunRing.position.y = rig.headHeight + 0.15;
  stunRing.material = stunMat;
  stunRing.parent = root;
  stunRing.isVisible = false;
  stunRing.isPickable = false;

  let currentAnim: UnitAnimState = 'idle';
  let animPhase = Math.random() * Math.PI * 2;
  let attackPulse = 0;
  let baseScale = rig.defaultScale;
  let growthScale = 1.0;
  let isDead = false;
  let isHitFlash = false;
  let isChilled = false;
  let isEnraged = false;
  const applySummonScale = () => {
    const total = baseScale * growthScale;
    modelRoot.scaling.setAll(total);
    groundRing.scaling.setAll(Math.min(2.6, total * 1.1));
  };
  applySummonScale();

  const refreshTint = () => {
    for (const m of mats) {
      const base = origEmissive.get(m) ?? Color3.Black();
      if (isHitFlash) m.emissiveColor = base.add(new Color3(0.32, 0.25, 0.2));
      else if (isEnraged) m.emissiveColor = base.add(new Color3(0.24, 0.04, 0.01));
      else if (isChilled) m.emissiveColor = base.add(new Color3(0.06, 0.22, 0.42));
      else m.emissiveColor.copyFrom(base);
    }
  };

  return {
    root,
    modelRoot,
    sourceLabel: rig.label,
    playAnim(state: UnitAnimState, _speedRatio = 1, forceRestart = false) {
      if (state === 'attack' || state === 'cast' || state === 'spin') attackPulse = 1.0;
      if (state === 'death') isDead = true;
      if (forceRestart || currentAnim !== state) currentAnim = state;
    },
    setHitFlash(active: boolean) {
      isHitFlash = active;
      refreshTint();
    },
    setChilled(chilled: boolean) {
      isChilled = chilled;
      refreshTint();
    },
    setShielded() {},
    setRagnarok(active: boolean) {
      isEnraged = active;
      if (rig.enragedFormNode) {
        rig.enragedFormNode.setEnabled(active && !isDead);
      }
      refreshTint();
    },
    setGrowthScale(mult: number) {
      growthScale = Math.max(0.7, Math.min(1.85, mult));
      if (!isDead) applySummonScale();
    },
    setStarVisual(star: 1 | 2 | 3, _role?: HeroRole, _cost?: number) {
      const mult = star === 3 ? 1.18 : star === 2 ? 1.1 : 1.0;
      baseScale = rig.defaultScale * mult;
      applySummonScale();
    },
    setBossVisual(bossScale: number) {
      baseScale = Math.max(rig.defaultScale, rig.defaultScale * bossScale);
      applySummonScale();
    },
    setDeathMarked() {},
    setStunnedVisual(stunned: boolean) {
      stunRing.isVisible = stunned && !isDead;
    },
    updateVisualEffects(dt: number) {
      animPhase += dt * (currentAnim === 'move' ? 8.5 : 3.6);
      if (attackPulse > 0) attackPulse = Math.max(0, attackPulse - dt * 3.1);
      if (stunRing.isVisible) stunRing.rotation.y += dt * 4.2;
      if (rig.orbitNode && !isDead) rig.orbitNode.rotation.y += dt * 1.8;

      if (isDead) {
        rig.bodyGroup.rotation.x = Math.min(Math.PI * 0.48, rig.bodyGroup.rotation.x + dt * 5.2);
        rig.bodyGroup.position.y = Math.max(-0.3, rig.bodyGroup.position.y - dt * 1.5);
        modelRoot.scaling.y = Math.max(baseScale * 0.5, modelRoot.scaling.y - dt * baseScale * 1.1);
        return;
      }

      const bob = Math.sin(animPhase) * (currentAnim === 'move' ? 0.08 : 0.045);
      const lunge = Math.sin(attackPulse * Math.PI) * 0.38;
      rig.bodyGroup.position.y = rig.baseHoverY + bob;
      rig.bodyGroup.position.z = lunge;
      rig.bodyGroup.rotation.x = attackPulse > 0 ? 0.2 * Math.sin(attackPulse * Math.PI) : 0;

      if (rig.leftLimb && rig.rightLimb) {
        const swing =
          attackPulse > 0
            ? -Math.sin(attackPulse * Math.PI) * 1.1
            : currentAnim === 'move'
              ? Math.sin(animPhase) * 0.52
              : Math.sin(animPhase * 0.7) * 0.08;
        rig.leftLimb.rotation.x = swing;
        rig.rightLimb.rotation.x = attackPulse > 0 ? swing : -swing;
      }
      if (rig.jawNode) {
        rig.jawNode.rotation.x = attackPulse > 0 ? 0.42 * Math.sin(attackPulse * Math.PI) : 0.08 + Math.sin(animPhase) * 0.05;
      }
      if (rig.tailNode) {
        rig.tailNode.rotation.y = Math.sin(animPhase * 1.3) * 0.34;
      }
    },
    setUntargetableGhost(ghost: boolean) {
      modelRoot.setEnabled(!ghost);
    },
    setDeadVisual(dead: boolean) {
      isDead = dead;
      groundRing.isVisible = false;
      if (dead) {
        stunRing.isVisible = false;
        if (rig.enragedFormNode) rig.enragedFormNode.setEnabled(false);
        const slate = new Color3(0.18, 0.2, 0.26);
        for (const m of mats) {
          m.emissiveColor = Color3.Black();
          if (m instanceof PBRMaterial) {
            const orig = origAlbedo.get(m);
            if (orig) m.albedoColor = Color3.Lerp(orig, slate, 0.74);
          }
        }
        for (const mesh of meshes) {
          mesh.visibility = 0.62;
          shadowGenerator.removeShadowCaster(mesh);
        }
      } else {
        rig.bodyGroup.rotation.x = 0;
        rig.bodyGroup.position.y = rig.baseHoverY;
        modelRoot.scaling.setAll(baseScale);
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
      ringMat.emissiveColor = selected ? new Color3(1.0, 0.9, 0.36) : Color3.FromHexString(ringHex);
    },
    setGoldenStasis(active: boolean) {
      for (const m of mats) {
        m.emissiveColor = active ? new Color3(0.65, 0.45, 0.08) : (origEmissive.get(m) ?? Color3.Black()).clone();
      }
    },
    getHeadWorldPosition() {
      return root.position.add(new Vector3(0, rig.headHeight * baseScale, 0));
    },
    getMuzzleWorldPosition() {
      return root.position.add(rig.muzzleOffset.scale(baseScale));
    },
    dispose() {
      for (const m of meshes) {
        shadowGenerator.removeShadowCaster(m);
        m.dispose();
      }
      for (const mat of mats) mat.dispose();
      groundRing.dispose();
      ringMat.dispose();
      stunRing.dispose();
      stunMat.dispose();
      modelRoot.dispose();
      root.dispose();
    },
  };
}
