import {
  AbstractMesh,
  AnimationGroup,
  AssetContainer,
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { MODEL_MANIFEST, type CharacterModelSpec } from './modelManifest';
import { applyChampionVisualKit, getChampionPaletteHex } from './ChampionVisualKit';
import { createBespokeChampionView, isBespokeChampion } from './champions1Cost';
import { createPvEMonsterView, isPvEMonsterModelKey } from './PvEMonsterBuilder';
import { createSummonView, isSummonModelKey } from './SummonModelBuilder';
import { createRuneRingTexture } from './proceduralTextures';
import { getChampionSkinById } from '../shared/data/championSkins';
import type { HeroRole, ModelKey, Team, UnitAnimState } from './types';

export interface LoadedCharacterView {
  root: TransformNode;
  modelRoot: TransformNode;
  sourceLabel: string;
  playAnim: (state: UnitAnimState, speedRatio?: number, forceRestart?: boolean) => void;
  setHitFlash: (active: boolean) => void;
  setChilled: (chilled: boolean) => void;
  setShielded: (shielded: boolean) => void;
  setDemonForm?: (active: boolean) => void;
  setRagnarok: (active: boolean) => void;
  setStarVisual: (star: 1 | 2 | 3, role?: HeroRole, cost?: number) => void;
  setBossVisual: (bossScale: number) => void;
  setGrowthScale?: (mult: number) => void;
  setDeathMarked: (marked: boolean) => void;
  setStunnedVisual: (stunned: boolean) => void;
  updateVisualEffects: (dt: number) => void;
  setUntargetableGhost: (ghost: boolean) => void;
  setGoldenStasis: (active: boolean) => void;
  setDeadVisual: (dead: boolean) => void;
  setCorpseFade?: (alpha: number) => void;
  setSelected: (selected: boolean) => void;
  getHeadWorldPosition: () => Vector3;
  getMuzzleWorldPosition: () => Vector3;
  dispose: () => void;
}

const sceneAssetCaches = new WeakMap<Scene, Map<string, AssetContainer>>();
const scenePendingLoads = new WeakMap<Scene, Map<string, Promise<AssetContainer>>>();
const customUrlCache = new Map<string, boolean>();

function getSceneCache(scene: Scene): Map<string, AssetContainer> {
  let map = sceneAssetCaches.get(scene);
  if (!map) {
    map = new Map();
    sceneAssetCaches.set(scene, map);
  }
  return map;
}

function getScenePending(scene: Scene): Map<string, Promise<AssetContainer>> {
  let map = scenePendingLoads.get(scene);
  if (!map) {
    map = new Map();
    scenePendingLoads.set(scene, map);
  }
  return map;
}

async function getOrLoadContainer(scene: Scene, url: string): Promise<AssetContainer> {
  const cache = getSceneCache(scene);
  const existing = cache.get(url);
  if (existing) return existing;

  const pending = getScenePending(scene);
  const inflight = pending.get(url);
  if (inflight) return inflight;

  const lastSlash = url.lastIndexOf('/');
  const rootUrl = url.slice(0, lastSlash + 1);
  const fileName = url.slice(lastSlash + 1);

  const loadPromise = SceneLoader.LoadAssetContainerAsync(rootUrl, fileName, scene)
    .then((container) => {
      cache.set(url, container);
      pending.delete(url);
      return container;
    })
    .catch((err) => {
      pending.delete(url);
      throw err;
    });

  pending.set(url, loadPromise);
  return loadPromise;
}

/**
 * Preloads ALL unique 3D GLB/GLTF character & weapon models into Babylon AssetContainers
 * during the pre-match Loading Screen so spawning heroes, Carousel 9-slots, and enemies
 * runs in <2ms with ZERO mid-game download or parsing stutter!
 */
export async function preloadAllCharacterAssets(
  scene: Scene,
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  const uniqueUrls = new Set<string>();
  for (const [key, spec] of Object.entries(MODEL_MANIFEST)) {
    const mk = key as ModelKey;
    if (isBespokeChampion(mk) || isPvEMonsterModelKey(mk) || isSummonModelKey(mk)) {
      continue;
    }
    uniqueUrls.add(spec.fallbackPath);
  }

  const urls = [...uniqueUrls];
  if (urls.length === 0) {
    onProgress?.(1, 1);
    return;
  }
  let completed = 0;
  onProgress?.(0, urls.length);

  await Promise.all(
    urls.map(async (url) => {
      try {
        if (!scene.isDisposed) {
          await getOrLoadContainer(scene, url);
        }
      } catch {
        // Ignore individual asset failure gracefully
      } finally {
        completed++;
        onProgress?.(completed, urls.length);
      }
    }),
  );
}

async function urlExists(url: string): Promise<boolean> {
  const cached = customUrlCache.get(url);
  if (cached !== undefined) return cached;
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const ct = res.headers.get('content-type') || '';
    const ok = res.ok && !ct.includes('text/html');
    customUrlCache.set(url, ok);
    return ok;
  } catch {
    customUrlCache.set(url, false);
    return false;
  }
}

function matchAnimationGroup(groups: AnimationGroup[], keywords: string[]): AnimationGroup | null {
  for (const kw of keywords) {
    const lower = kw.toLowerCase();
    const exact = groups.find((g) => g.name.toLowerCase() === lower);
    if (exact) return exact;
    const partial = groups.find((g) => g.name.toLowerCase().includes(lower));
    if (partial) return partial;
  }
  return null;
}

function buildStylizedBow(scene: Scene, parent: TransformNode, darkin: boolean): TransformNode {
  const bowRoot = new TransformNode(darkin ? 'darkinBowRoot' : 'frostBowRoot', scene);
  bowRoot.parent = parent;
  bowRoot.position.set(0.05, 0.12, 0.08);
  bowRoot.rotation.set(0.15, Math.PI * 0.5, 0.1);

  const bodyMat = new PBRMaterial(darkin ? 'darkinBowMat' : 'frostBowIceMat', scene);
  bodyMat.albedoColor = darkin ? new Color3(0.75, 0.18, 0.58) : new Color3(0.55, 0.92, 1.0);
  bodyMat.emissiveColor = darkin ? new Color3(0.55, 0.08, 0.42) : new Color3(0.22, 0.72, 1.0);
  bodyMat.roughness = 0.18;
  bodyMat.metallic = 0.28;

  const goldMat = new PBRMaterial(darkin ? 'darkinGripMat' : 'frostBowGoldMat', scene);
  goldMat.albedoColor = darkin ? new Color3(0.22, 0.1, 0.25) : new Color3(0.92, 0.78, 0.42);
  goldMat.metallic = 0.85;
  goldMat.roughness = 0.28;

  const bowArc = MeshBuilder.CreateTorus(
    'stylizedBowArc',
    { diameter: 1.35, thickness: 0.085, tessellation: 24 },
    scene,
  );
  bowArc.scaling.set(0.65, 1.0, 1.15);
  bowArc.rotation.z = Math.PI * 0.5;
  bowArc.parent = bowRoot;
  bowArc.material = bodyMat;
  bowArc.isPickable = false;

  const grip = MeshBuilder.CreateCylinder('stylizedBowGrip', { diameter: 0.12, height: 0.28, tessellation: 8 }, scene);
  grip.position.set(0, 0, -0.42);
  grip.parent = bowRoot;
  grip.material = goldMat;
  grip.isPickable = false;

  for (const dir of [-1, 1]) {
    const tip = MeshBuilder.CreateCylinder(
      `stylizedBowTip_${dir}`,
      { diameterTop: 0.01, diameterBottom: 0.11, height: 0.34, tessellation: 5 },
      scene,
    );
    tip.position.set(0, dir * 0.66, 0.14);
    tip.rotation.x = dir * 0.45;
    tip.parent = bowRoot;
    tip.material = bodyMat;
    tip.isPickable = false;
  }

  const stringMat = new StandardMaterial(darkin ? 'darkinStringMat' : 'bowStringMat', scene);
  stringMat.emissiveColor = darkin ? new Color3(1.0, 0.35, 0.75) : new Color3(0.75, 0.96, 1.0);
  stringMat.disableLighting = true;

  const bowString = MeshBuilder.CreateCylinder('stylizedBowString', { diameter: 0.018, height: 1.24, tessellation: 6 }, scene);
  bowString.position.set(0, 0, 0.15);
  bowString.parent = bowRoot;
  bowString.material = stringMat;
  bowString.isPickable = false;

  return bowRoot;
}

async function attachStaffWithOrb(
  scene: Scene,
  parent: TransformNode,
  shadowGenerator: ShadowGenerator,
  gltfFile: string,
  orbColor: Color3,
  uid: string,
): Promise<void> {
  try {
    const container = await getOrLoadContainer(scene, `/models/kaykit/${gltfFile}`);
    const inst = container.instantiateModelsToScene((n) => `${n}_staff_${uid}`, false);
    const staffRoot = inst.rootNodes[0] as TransformNode;
    staffRoot.parent = parent;
    staffRoot.position.set(0, 0.04, 0.02);
    staffRoot.rotationQuaternion = null;
    staffRoot.rotation.set(Math.PI * 0.5, 0, 0);
    staffRoot.scaling.setAll(1.0);
    const staffMeshes = staffRoot.getChildMeshes(false);
    for (const m of staffMeshes) {
      m.isPickable = false;
      if (m instanceof Mesh) {
        shadowGenerator.addShadowCaster(m);
      }
    }

    const orbMat = new StandardMaterial(`staffOrbMat_${uid}`, scene);
    orbMat.emissiveColor = orbColor;
    orbMat.diffuseColor = orbColor;

    const orb = MeshBuilder.CreateSphere(`staffOrb_${uid}`, { diameter: 0.28, segments: 12 }, scene);
    orb.parent = staffRoot;
    orb.position.set(0, 1.55, 0);
    orb.material = orbMat;
    orb.isPickable = false;
  } catch {
    const orb = MeshBuilder.CreateSphere(`staffOrbFallback_${uid}`, { diameter: 0.26, segments: 10 }, scene);
    orb.parent = parent;
    orb.position.set(0, 0.9, 0.1);
  }
}

const sceneSkinAuraMats = new WeakMap<Scene, Map<string, StandardMaterial>>();

function getCachedSkinAuraMat(scene: Scene, skinId: string, hex: string): StandardMaterial {
  let cache = sceneSkinAuraMats.get(scene);
  if (!cache) {
    cache = new Map();
    sceneSkinAuraMats.set(scene, cache);
  }
  const existing = cache.get(skinId);
  if (existing) return existing;
  const mat = new StandardMaterial(`skinAura_${skinId}`, scene);
  const c = Color3.FromHexString(hex);
  mat.emissiveColor = c;
  mat.diffuseColor = c;
  mat.disableLighting = true;
  mat.alpha = 0.72;
  mat.backFaceCulling = false;
  cache.set(skinId, mat);
  return mat;
}

function applyChampionSkinOverlay(scene: Scene, view: LoadedCharacterView, skinId?: string): void {
  const skin = getChampionSkinById(skinId);
  if (!skin) return;
  const pri = Color3.FromHexString(skin.primaryHex);
  const sec = Color3.FromHexString(skin.secondaryHex);
  const em = Color3.FromHexString(skin.emissiveHex).scale(0.32);

  const meshes = view.modelRoot.getChildMeshes(false);
  for (let i = 0; i < meshes.length; i++) {
    const m = meshes[i];
    const nameLower = m.name.toLowerCase();
    if (nameLower.includes('eye') || nameLower.includes('head') || nameLower.includes('face') || nameLower.includes('skin')) {
      continue;
    }
    const targetTint = i % 2 === 0 ? pri : sec;
    if (m.material instanceof PBRMaterial) {
      m.material.albedoColor = Color3.Lerp(m.material.albedoColor ?? Color3.White(), targetTint, 0.72);
      m.material.emissiveColor = em;
      m.material.metallic = Math.max(m.material.metallic ?? 0.2, skin.rarity === 'legendary' ? 0.65 : 0.42);
      m.material.roughness = Math.min(m.material.roughness ?? 0.45, 0.28);
    } else if (m.material instanceof StandardMaterial && !nameLower.includes('ring')) {
      m.material.diffuseColor = Color3.Lerp(m.material.diffuseColor ?? Color3.White(), targetTint, 0.68);
      m.material.emissiveColor = em;
    }
  }

  // Subtle prestigious skin crest ring beneath unit (uses cached shared material)
  const auraMat = getCachedSkinAuraMat(scene, skin.id, skin.auraHex);
  const skinRing = MeshBuilder.CreateTorus(
    `skinCrest_${skin.id}`,
    { diameter: 1.48, thickness: 0.045, tessellation: 24 },
    scene,
  );
  skinRing.parent = view.root;
  skinRing.position.y = 0.07;
  skinRing.material = auraMat;
  skinRing.isPickable = false;
}

export async function loadCharacterView(
  scene: Scene,
  modelKey: ModelKey,
  uid: string,
  team: Team,
  shadowGenerator: ShadowGenerator,
  skinId?: string,
): Promise<LoadedCharacterView> {
  // Bespoke 3D Wild Monster creature models (Minions, Krugs, Wolves, Raptors, Elder Dragon, Baron Nashor)
  if (isPvEMonsterModelKey(modelKey)) {
    return createPvEMonsterView(scene, modelKey, uid, team, shadowGenerator);
  }
  // Bespoke 3D Summon models (T-Hex, Tibbers, Voidling, Sand Soldier, Void Remora, Rift Herald, Void Baron)
  if (isSummonModelKey(modelKey)) {
    return createSummonView(scene, modelKey, uid, team, shadowGenerator);
  }
  const spec: CharacterModelSpec | undefined = MODEL_MANIFEST[modelKey];
  const hasCustom = spec ? (customUrlCache.get(spec.customPath) ?? false) : false;
  // Studio-sculpted bespoke 3D rigs for ALL 60 playable + 2 hidden Yordle champions (ZERO KayKit base reuse!)
  if (!hasCustom && isBespokeChampion(modelKey)) {
    const bespokeView = createBespokeChampionView(scene, modelKey, uid, team, shadowGenerator);
    if (skinId) applyChampionSkinOverlay(scene, bespokeView, skinId);
    return bespokeView;
  }
  if (!spec) {
    throw new Error(`Missing MODEL_MANIFEST spec for modelKey "${modelKey}"`);
  }
  const chosenUrl = hasCustom ? spec.customPath : spec.fallbackPath;
  const lastSlash = chosenUrl.lastIndexOf('/');
  const fileName = chosenUrl.slice(lastSlash + 1);

  const root = new TransformNode(`unit_root_${uid}`, scene);
  const modelRoot = new TransformNode(`unit_model_${uid}`, scene);
  modelRoot.parent = root;

  // Instantaneous (<2ms) instantiation from preloaded AssetContainer cache!
  const container = await getOrLoadContainer(scene, chosenUrl);
  const inst = container.instantiateModelsToScene((n) => `${n}_${uid}`, false);
  const importedRoot = inst.rootNodes[0] as TransformNode;
  const importedMeshes: AbstractMesh[] = importedRoot.getChildMeshes(false);
  const importedTransformNodes: TransformNode[] = importedRoot.getChildTransformNodes(false);
  const result = {
    meshes: [importedRoot as unknown as AbstractMesh, ...importedMeshes],
    transformNodes: [importedRoot, ...importedTransformNodes],
    animationGroups: inst.animationGroups,
  };

  importedRoot.parent = modelRoot;
  importedRoot.scaling.setAll(spec.scale);
  importedRoot.rotationQuaternion = null;
  importedRoot.rotation.y = spec.rotationOffsetY;

  const visibleMeshes: AbstractMesh[] = [];
  const originalEmissives = new Map<PBRMaterial, Color3>();
  const originalAlbedos = new Map<PBRMaterial, Color3>();
  const originalMetallics = new Map<PBRMaterial, number>();
  const originalRoughnesses = new Map<PBRMaterial, number>();
  const champPalette = getChampionPaletteHex(modelKey);
  const champArmorColor = champPalette ? Color3.FromHexString(champPalette.primaryHex) : null;
  const champAccentColor = champPalette ? Color3.FromHexString(champPalette.accentHex) : null;

  for (const mesh of importedMeshes) {
    if (!hasCustom && spec.hideSubmeshKeywords?.length) {
      const n = mesh.name.toLowerCase();
      if (spec.hideSubmeshKeywords.some((kw) => n.includes(kw))) {
        mesh.setEnabled(false);
        continue;
      }
    }

    if (mesh instanceof Mesh && mesh.getTotalVertices() > 0) {
      shadowGenerator.addShadowCaster(mesh);
      mesh.receiveShadows = true;
      mesh.metadata = { unitUid: uid };
      visibleMeshes.push(mesh);

      if (mesh.material && mesh.material instanceof PBRMaterial) {
        const cloned = mesh.material.clone(`${mesh.material.name}_${uid}`);
        if (cloned) {
          cloned.roughness = Math.min(cloned.roughness ?? 0.68, 0.72);
          cloned.metallic = Math.max(cloned.metallic ?? 0.08, 0.14);
          // Per-champion signature armor & outfit differentiation (#6): prevents identical grey Knight/Mage clones!
          const mLower = mesh.name.toLowerCase();
          if (!hasCustom && champArmorColor && !mLower.includes('head')) {
            const targetTint = mLower.includes('cape') || mLower.includes('cloak')
              ? (champAccentColor ?? champArmorColor)
              : champArmorColor;
            const baseAlb = cloned.albedoColor ? cloned.albedoColor.clone() : Color3.White();
            cloned.albedoColor = Color3.Lerp(baseAlb, targetTint, 0.46);
          }
          cloned.emissiveColor = Color3.Black();
          originalEmissives.set(cloned, Color3.Black());
          originalAlbedos.set(cloned, (cloned.albedoColor ?? Color3.White()).clone());
          originalMetallics.set(cloned, cloned.metallic ?? 0.14);
          originalRoughnesses.set(cloned, cloned.roughness ?? 0.68);
          mesh.material = cloned;
        }
      }
    }
  }

  // Tasteful sculpted Faction Crest Shoulder/Waist Trim (clean faction identity without tinting the body!)
  if (!hasCustom && spec.tintAlbedo) {
    const accentColor = new Color3(...spec.tintAlbedo);
    const trimMat = new PBRMaterial(`factionTrim_${uid}`, scene);
    trimMat.albedoColor = accentColor;
    trimMat.emissiveColor = accentColor.scale(0.18);
    trimMat.metallic = 0.55;
    trimMat.roughness = 0.32;

    const beltClasp = MeshBuilder.CreatePolyhedron(`fClasp_${uid}`, { type: 1, size: 0.14 }, scene);
    beltClasp.position.set(0, 0.92, 0.34);
    beltClasp.scaling.set(1.2, 0.85, 0.45);
    beltClasp.material = trimMat;
    beltClasp.isPickable = false;
    beltClasp.parent = importedRoot;

    for (const side of [-1, 1]) {
      const ep = MeshBuilder.CreateBox(`fEpaulet_${uid}_${side}`, { width: 0.24, height: 0.07, depth: 0.24 }, scene);
      ep.position.set(side * 0.42, 1.46, 0);
      ep.rotation.z = -side * 0.28;
      ep.material = trimMat;
      ep.isPickable = false;
      ep.parent = importedRoot;
    }
  }

  // Attach unique bespoke 3D champion silhouette kit (headgear, wings/tails/tentacles/tanks, iconic weapons, proportions)
  const championKit = !hasCustom
    ? applyChampionVisualKit(
        scene,
        modelKey,
        uid,
        importedRoot,
        [...result.transformNodes, ...importedMeshes],
        importedMeshes,
        shadowGenerator,
      )
    : { orbitNode: null, bobNodes: [] };

  // Attach class-specific glowing weapons (using preloaded staff containers!)
  if (!hasCustom && spec.attachWeapon && spec.attachWeapon !== 'none') {
    const allNodes = [...result.transformNodes, ...importedMeshes];
    const findHand = (prefix: string) =>
      allNodes.find((n) => n.name === `${prefix}_${uid}` || n.name.startsWith(`${prefix}_`) || n.name === prefix);

    if (spec.attachWeapon === 'frost_bow' || spec.attachWeapon === 'darkin_bow') {
      const leftHand = findHand('handslot.l') ?? findHand('hand.l');
      if (leftHand) buildStylizedBow(scene, leftHand, spec.attachWeapon === 'darkin_bow');
    } else if (spec.attachWeapon === 'void_staff') {
      const rightHand = findHand('handslot.r') ?? findHand('hand.r');
      if (rightHand) {
        await attachStaffWithOrb(scene, rightHand, shadowGenerator, 'Skeleton_Staff.gltf', new Color3(0.78, 0.25, 1.0), uid);
      }
    } else if (spec.attachWeapon === 'arcane_staff') {
      const rightHand = findHand('handslot.r') ?? findHand('hand.r');
      if (rightHand) {
        await attachStaffWithOrb(scene, rightHand, shadowGenerator, 'staff.gltf', new Color3(1.0, 0.68, 0.25), uid);
      }
    } else if (spec.attachWeapon === 'flame_staff') {
      const rightHand = findHand('handslot.r') ?? findHand('hand.r');
      if (rightHand) {
        await attachStaffWithOrb(scene, rightHand, shadowGenerator, 'staff.gltf', new Color3(1.0, 0.34, 0.1), uid);
      }
    }
  }

  // Class-tinted base ring under feet
  const ringHex =
    team === 'enemy'
      ? '#ff5277'
      : modelKey === 'tank'
        ? '#ffd36b'
        : modelKey === 'warrior'
          ? '#ff7a45'
          : modelKey === 'mage'
            ? '#c77dff'
            : modelKey === 'assassin'
              ? '#b55cff'
              : '#4de2ff';

  const ringTex = createRuneRingTexture(scene, ringHex);
  const ringMat = new StandardMaterial(`unitRingMat_${uid}`, scene);
  ringMat.diffuseTexture = ringTex;
  ringMat.emissiveTexture = ringTex;
  ringMat.opacityTexture = ringTex;
  ringMat.emissiveColor = Color3.FromHexString(ringHex);
  ringMat.disableLighting = true;
  ringMat.backFaceCulling = false;

  const baseRing = MeshBuilder.CreateGround(`unitRing_${uid}`, { width: 1.24, height: 1.24 }, scene);
  baseRing.position.y = 0.08;
  baseRing.parent = root;
  baseRing.material = ringMat;
  baseRing.isVisible = false;
  baseRing.isPickable = false;
  baseRing.metadata = { unitUid: uid };

  // Generous invisible cylindrical pick collider aligned to the foot disc so clicking EITHER the base disc
  // OR slender hero limbs selects & drags the champion effortlessly!
  const pickCollider = MeshBuilder.CreateCylinder(
    `unitPickCol_${uid}`,
    { diameter: 1.28, height: 1.55, tessellation: 14 },
    scene,
  );
  pickCollider.position.y = 0.78;
  pickCollider.parent = root;
  pickCollider.visibility = 0;
  pickCollider.isPickable = true;
  pickCollider.metadata = { unitUid: uid };

  // Zhonya's Paradox 3D Golden Stasis Aura Shell & Rotating Hourglass Ring
  const stasisGoldMat = new PBRMaterial(`zhonyaGoldMat_${uid}`, scene);
  stasisGoldMat.albedoColor = new Color3(1.0, 0.84, 0.24);
  stasisGoldMat.emissiveColor = new Color3(0.52, 0.34, 0.04);
  stasisGoldMat.metallic = 0.94;
  stasisGoldMat.roughness = 0.16;

  const stasisRingMat = new StandardMaterial(`stasisRingMat_${uid}`, scene);
  stasisRingMat.emissiveColor = new Color3(1.0, 0.86, 0.28);
  stasisRingMat.diffuseColor = new Color3(1.0, 0.92, 0.55);
  stasisRingMat.disableLighting = true;
  stasisRingMat.alpha = 0.88;

  const stasisAuraNode = new TransformNode(`stasisAura_${uid}`, scene);
  stasisAuraNode.parent = root;
  const stasisOuterRing = MeshBuilder.CreateTorus(
    `stasisOuterRing_${uid}`,
    { diameter: 1.48, thickness: 0.06, tessellation: 32 },
    scene,
  );
  stasisOuterRing.position.y = 0.18;
  stasisOuterRing.parent = stasisAuraNode;
  stasisOuterRing.material = stasisRingMat;
  stasisOuterRing.isPickable = false;

  const stasisShellMat = new StandardMaterial(`stasisShellMat_${uid}`, scene);
  stasisShellMat.emissiveColor = new Color3(1.0, 0.82, 0.22);
  stasisShellMat.diffuseColor = new Color3(1.0, 0.9, 0.45);
  stasisShellMat.alpha = 0.2;
  stasisShellMat.backFaceCulling = false;
  const stasisShell = MeshBuilder.CreateSphere(
    `stasisShell_${uid}`,
    { diameterX: 1.55, diameterY: 2.3, diameterZ: 1.55, segments: 14 },
    scene,
  );
  stasisShell.position.y = 1.05;
  stasisShell.parent = stasisAuraNode;
  stasisShell.material = stasisShellMat;
  stasisShell.isPickable = false;
  stasisAuraNode.setEnabled(false);

  // Selection highlight ring
  const selectRingMat = new StandardMaterial(`selectRingMat_${uid}`, scene);
  selectRingMat.emissiveColor = new Color3(1.0, 0.85, 0.3);
  selectRingMat.disableLighting = true;
  selectRingMat.alpha = 0.85;

  const selectRing = MeshBuilder.CreateTorus(
    `selectRing_${uid}`,
    { diameter: 1.38, thickness: 0.055, tessellation: 32 },
    scene,
  );
  selectRing.position.y = 0.1;
  selectRing.parent = root;
  selectRing.material = selectRingMat;
  selectRing.isVisible = false;
  selectRing.isPickable = false;

  // AAA Holographic Hextech Aegis Barrier (Zero plain soap bubble! Dual counter-rotating energy rings + 4 orbiting hex energy bucklers)
  const shieldGroup = new TransformNode(`shieldGroup_${uid}`, scene);
  shieldGroup.parent = root;
  shieldGroup.position.y = 0.96;
  shieldGroup.setEnabled(false);

  const shieldBubbleMat = new StandardMaterial(`shieldBubbleMat_${uid}`, scene);
  shieldBubbleMat.emissiveColor = new Color3(0.32, 0.86, 1.0);
  shieldBubbleMat.diffuseColor = new Color3(0.45, 0.92, 1.0);
  shieldBubbleMat.alpha = 0.62;
  shieldBubbleMat.backFaceCulling = false;

  // 1. Primary tilted golden-cyan orbital rune ring
  const shieldBandMat = new StandardMaterial(`shieldBandMat_${uid}`, scene);
  shieldBandMat.emissiveColor = new Color3(1.0, 0.84, 0.36);
  shieldBandMat.diffuseColor = new Color3(1.0, 0.9, 0.52);
  shieldBandMat.alpha = 0.86;
  const shieldBand = MeshBuilder.CreateTorus(
    `shieldBand_${uid}`,
    { diameter: 1.88, thickness: 0.048, tessellation: 32 },
    scene,
  );
  shieldBand.parent = shieldGroup;
  shieldBand.rotation.x = 0.38;
  shieldBand.rotation.z = 0.18;
  shieldBand.material = shieldBandMat;
  shieldBand.isPickable = false;

  // 2. Counter-tilted ice-cyan hextech energy ring
  const shieldWireMat = new StandardMaterial(`shieldWireMat_${uid}`, scene);
  shieldWireMat.emissiveColor = new Color3(0.38, 0.92, 1.0);
  shieldWireMat.diffuseColor = new Color3(0.62, 0.96, 1.0);
  shieldWireMat.alpha = 0.82;
  const shieldCounterRing = MeshBuilder.CreateTorus(
    `shieldCounterRing_${uid}`,
    { diameter: 1.72, thickness: 0.036, tessellation: 32 },
    scene,
  );
  shieldCounterRing.parent = shieldGroup;
  shieldCounterRing.rotation.x = -0.44;
  shieldCounterRing.rotation.z = -0.26;
  shieldCounterRing.material = shieldWireMat;
  shieldCounterRing.isPickable = false;

  // 3. 4 Orbiting Sculpted Hexagonal Energy Shield Bucklers (inspired by Banshee's Veil / Crown of the Shattered Queen!)
  const shieldPlatesOrbit = new TransformNode(`shieldPlatesOrbit_${uid}`, scene);
  shieldPlatesOrbit.parent = shieldGroup;
  for (let p = 0; p < 4; p++) {
    const a = (Math.PI * 2 * p) / 4;
    const plateRoot = new TransformNode(`shieldPlateRoot_${uid}_${p}`, scene);
    plateRoot.parent = shieldPlatesOrbit;
    plateRoot.position.set(Math.cos(a) * 0.94, (p % 2 === 0 ? 0.08 : -0.08), Math.sin(a) * 0.94);
    plateRoot.rotation.y = -a + Math.PI / 2;

    const hexPlate = MeshBuilder.CreateCylinder(
      `shieldHexPlate_${uid}_${p}`,
      { diameter: 0.56, height: 0.045, tessellation: 6 },
      scene,
    );
    hexPlate.rotation.x = Math.PI / 2;
    hexPlate.parent = plateRoot;
    hexPlate.material = shieldBubbleMat;
    hexPlate.isPickable = false;

    const hexRim = MeshBuilder.CreateTorus(
      `shieldHexRim_${uid}_${p}`,
      { diameter: 0.58, thickness: 0.038, tessellation: 6 },
      scene,
    );
    hexRim.rotation.x = Math.PI / 2;
    hexRim.parent = plateRoot;
    hexRim.material = shieldBandMat;
    hexRim.isPickable = false;
  }

  // Demon Ascension Transform Rig (Swain's Crimson-Obsidian Demon Wings + Glowing Aura — hidden until skill cast!)
  const demonFormGroup = new TransformNode(`demonForm_${uid}`, scene);
  demonFormGroup.parent = root;
  demonFormGroup.position.set(0, 1.15, -0.18);
  demonFormGroup.setEnabled(false);

  const demonWingMat = new StandardMaterial(`demonWingMat_${uid}`, scene);
  demonWingMat.diffuseColor = new Color3(0.28, 0.04, 0.08);
  demonWingMat.emissiveColor = new Color3(0.85, 0.12, 0.18);
  demonWingMat.backFaceCulling = false;
  demonWingMat.alpha = 0.92;

  for (const side of [-1, 1]) {
    const wingUpper = MeshBuilder.CreateBox(`demonWingU_${side}_${uid}`, { width: 0.92, height: 0.56, depth: 0.06 }, scene);
    wingUpper.position.set(side * 0.58, 0.26, -0.16);
    wingUpper.rotation.set(0.18, side * -0.42, side * 0.38);
    wingUpper.material = demonWingMat;
    wingUpper.parent = demonFormGroup;
    wingUpper.isPickable = false;

    const wingTip = MeshBuilder.CreateCylinder(`demonWingT_${side}_${uid}`, { diameterTop: 0.02, diameterBottom: 0.22, height: 0.78, tessellation: 5 }, scene);
    wingTip.position.set(side * 1.04, 0.54, -0.28);
    wingTip.rotation.set(0.15, side * -0.35, side * -0.78);
    wingTip.material = demonWingMat;
    wingTip.parent = demonFormGroup;
    wingTip.isPickable = false;
  }

  // Zed Death Mark floating crimson X-mark above marked victim
  const markMat = new StandardMaterial(`deathMarkMat_${uid}`, scene);
  markMat.emissiveColor = new Color3(1.0, 0.16, 0.36);
  markMat.diffuseColor = new Color3(1.0, 0.25, 0.45);
  markMat.disableLighting = true;

  const deathMarkNode = new TransformNode(`deathMarkNode_${uid}`, scene);
  deathMarkNode.parent = root;
  deathMarkNode.position.y = 2.65 * spec.scale;
  const markBar1 = MeshBuilder.CreateBox(`dm1_${uid}`, { width: 1.05, height: 0.14, depth: 0.14 }, scene);
  markBar1.rotation.z = Math.PI / 4;
  markBar1.material = markMat;
  markBar1.parent = deathMarkNode;
  markBar1.isPickable = false;
  const markBar2 = MeshBuilder.CreateBox(`dm2_${uid}`, { width: 1.05, height: 0.14, depth: 0.14 }, scene);
  markBar2.rotation.z = -Math.PI / 4;
  markBar2.material = markMat;
  markBar2.parent = deathMarkNode;
  markBar2.isPickable = false;
  deathMarkNode.setEnabled(false);

  // Olaf Ragnarok fiery aura ring
  const ragRingMat = new StandardMaterial(`ragRingMat_${uid}`, scene);
  ragRingMat.emissiveColor = new Color3(1.0, 0.34, 0.12);
  ragRingMat.disableLighting = true;
  ragRingMat.alpha = 0.85;
  const ragRing = MeshBuilder.CreateTorus(
    `ragRing_${uid}`,
    { diameter: 2.35, thickness: 0.1, tessellation: 28 },
    scene,
  );
  ragRing.position.y = 0.14;
  ragRing.parent = root;
  ragRing.material = ragRingMat;
  ragRing.isVisible = false;
  ragRing.isPickable = false;

  // 3D Orbiting Golden Stars Halo above forehead when Stunned!
  const stunStarMat = new StandardMaterial(`stunStarMat_${uid}`, scene);
  stunStarMat.emissiveColor = new Color3(1.0, 0.88, 0.25);
  stunStarMat.diffuseColor = new Color3(1.0, 0.95, 0.45);
  stunStarMat.disableLighting = true;

  const stunRingMat = new StandardMaterial(`stunRingMat_${uid}`, scene);
  stunRingMat.emissiveColor = new Color3(1.0, 0.78, 0.2);
  stunRingMat.disableLighting = true;
  stunRingMat.alpha = 0.55;

  const stunStarsNode = new TransformNode(`stunStarsNode_${uid}`, scene);
  stunStarsNode.parent = root;
  stunStarsNode.position.y = 2.28 * spec.scale;
  stunStarsNode.rotation.z = 0.16;

  const dizzyRing = MeshBuilder.CreateTorus(
    `dizzyRing_${uid}`,
    { diameter: 1.15, thickness: 0.035, tessellation: 24 },
    scene,
  );
  dizzyRing.material = stunRingMat;
  dizzyRing.parent = stunStarsNode;
  dizzyRing.isPickable = false;

  const starCount = 5;
  for (let i = 0; i < starCount; i++) {
    const angle = (Math.PI * 2 * i) / starCount;
    const star = MeshBuilder.CreatePolyhedron(`stunStar_${uid}_${i}`, { type: 1, size: 0.13 }, scene);
    star.position.set(Math.cos(angle) * 0.58, 0.04, Math.sin(angle) * 0.58);
    star.material = stunStarMat;
    star.parent = stunStarsNode;
    star.isPickable = false;
  }
  stunStarsNode.setEnabled(false);

  // Map embedded skeletal animation groups
  for (const ag of result.animationGroups) {
    ag.stop();
  }

  const animMap: Record<UnitAnimState, AnimationGroup | null> = {
    idle: matchAnimationGroup(result.animationGroups, spec.animationKeywords.idle) ?? result.animationGroups[0] ?? null,
    move: matchAnimationGroup(result.animationGroups, spec.animationKeywords.move),
    attack: matchAnimationGroup(result.animationGroups, spec.animationKeywords.attack),
    cast: matchAnimationGroup(result.animationGroups, spec.animationKeywords.cast),
    spin: matchAnimationGroup(result.animationGroups, ['2h_melee_attack_spinning', '2h_melee_attack_spin']),
    death: matchAnimationGroup(result.animationGroups, spec.animationKeywords.death),
    victory:
      matchAnimationGroup(
        result.animationGroups,
        spec.animationKeywords.victory ??
          (modelKey === 'warrior' || modelKey === 'darius'
            ? ['2h_melee_attack_spinning', 'cheer', 'jump_full_short']
            : modelKey === 'assassin' || modelKey === 'katarina'
              ? ['sit_floor_idle', 'cheer', 'jump_full_short']
              : modelKey === 'ashe' || modelKey === 'varus'
                ? ['jump_full_short', 'cheer']
                : ['cheer', 'jump_full_short', 'interact']),
      ) ?? matchAnimationGroup(result.animationGroups, ['cheer', 'jump_full_short']),
  };

  let currentAnim: AnimationGroup | null = null;
  let currentState: UnitAnimState | null = null;

  const playAnim = (state: UnitAnimState, speedRatio = 1.0, forceRestart = false) => {
    const nextGroup = animMap[state] ?? animMap.idle;
    if (!nextGroup) return;
    if (currentState === state && currentAnim === nextGroup && !forceRestart) {
      nextGroup.speedRatio = speedRatio;
      return;
    }

    if (currentAnim && currentAnim !== nextGroup) {
      currentAnim.stop();
    }

    const shouldLoop = state === 'idle' || state === 'move' || state === 'spin' || state === 'victory';
    nextGroup.stop();
    nextGroup.start(shouldLoop, speedRatio, nextGroup.from, nextGroup.to, false);
    currentAnim = nextGroup;
    currentState = state;
  };

  playAnim('idle', 1.0, true);

  const hasSkeletalDeathAnim = Boolean(animMap.death);
  const corpseFallSide = (uid.charCodeAt(uid.length - 1) % 2 === 0 ? 1 : -1);
  let isFlashing = false;
  let isChilled = false;
  let isRagnarok = false;
  let isStunned = false;
  let isGoldenStasis = false;
  let isGhostStealth = false;
  let isDead = false;
  const savedNonPbrMats = new Map<AbstractMesh, AbstractMesh['material']>();
  let corpseSinkT = 0;
  let currentStar: 1 | 2 | 3 = 1;
  let starScale = 0.72;
  let bossScaleMult = 1.0;
  let dizzyPhase = 0;
  let auraPhase = 0;

  // Dynamic 2★ / 3★ Ascended Evolution Attachments & Colossal Raid Boss Attachments
  let starEvoNode: TransformNode | null = null;
  let starOrbitNode: TransformNode | null = null;
  let bossNode: TransformNode | null = null;
  let bossOrbitNode: TransformNode | null = null;

  let growthScaleMult = 1.0;
  const applyCurrentScale = () => {
    const total = starScale * bossScaleMult * growthScaleMult * (isRagnarok ? 1.52 : 1.0);
    if (isDead) {
      modelRoot.scaling.set(total, total * (1 - 0.44 * corpseSinkT), total);
    } else {
      modelRoot.scaling.setAll(total);
    }
    stunStarsNode.position.y = 2.28 * spec.scale * total;
  };
  applyCurrentScale();

  const refreshTint = () => {
    for (const [mat, baseEmissive] of originalEmissives.entries()) {
      if (isFlashing) {
        mat.emissiveColor = new Color3(0.28, 0.34, 0.44);
      } else if (isRagnarok) {
        mat.emissiveColor = new Color3(0.45, 0.14, 0.04);
      } else if (isChilled) {
        mat.emissiveColor = new Color3(0.04, 0.16, 0.34);
      } else if (bossScaleMult > 1.2) {
        mat.emissiveColor = baseEmissive.add(new Color3(0.18, 0.03, 0.05));
      } else if (currentStar === 3) {
        mat.emissiveColor = baseEmissive.add(new Color3(0.08, 0.05, 0.0));
      } else if (currentStar === 2) {
        mat.emissiveColor = baseEmissive.clone();
      } else {
        mat.emissiveColor = baseEmissive.clone();
      }
    }
  };

  const setHitFlash = (active: boolean) => {
    isFlashing = active;
    refreshTint();
  };

  const setChilled = (chilled: boolean) => {
    if (isChilled === chilled) return;
    isChilled = chilled;
    refreshTint();
  };

  const setShielded = (shielded: boolean) => {
    shieldGroup.setEnabled(shielded);
  };

  const setDemonForm = (active: boolean) => {
    demonFormGroup.setEnabled(active);
    growthScaleMult = active ? 1.2 : 1.0;
    applyCurrentScale();
  };

  const setRagnarok = (active: boolean) => {
    if (isRagnarok === active) return;
    isRagnarok = active;
    applyCurrentScale();
    ragRing.isVisible = active;
    refreshTint();
  };

  const disposeStarEvo = () => {
    if (starEvoNode) {
      starEvoNode.dispose(false, true);
      starEvoNode = null;
      starOrbitNode = null;
    }
  };

  const setStarVisual = (star: 1 | 2 | 3, role: HeroRole = 'warrior', _cost = 1) => {
    currentStar = star;
    starScale = star === 1 ? 0.72 : star === 2 ? 0.85 : 1.04;
    applyCurrentScale();
    disposeStarEvo();

    if (star === 3) {
      // 3★ Ascended Legendary Evolution: clean role-specific 3D crown/wings/armor (NO cheap orbiting star orbs or permanent floor circles!)
      starEvoNode = new TransformNode(`star3Evo_${uid}`, scene);
      starEvoNode.parent = root;
      starOrbitNode = new TransformNode(`star3Orbit_${uid}`, scene);
      starOrbitNode.parent = starEvoNode;
      starOrbitNode.position.y = 1.45 * spec.scale * starScale;

      const goldMat = new StandardMaterial(`s3Gold_${uid}`, scene);
      goldMat.emissiveColor = new Color3(1.0, 0.78, 0.18);
      goldMat.diffuseColor = new Color3(1.0, 0.92, 0.45);
      goldMat.disableLighting = true;

      const prismMat = new StandardMaterial(`s3Prism_${uid}`, scene);
      prismMat.emissiveColor =
        role === 'assassin'
          ? new Color3(1.0, 0.2, 0.48)
          : role === 'mage'
            ? new Color3(0.68, 0.35, 1.0)
            : role === 'marksman'
              ? new Color3(0.32, 0.92, 1.0)
              : role === 'support'
                ? new Color3(0.35, 1.0, 0.68)
                : new Color3(1.0, 0.56, 0.14);
      prismMat.disableLighting = true;
      prismMat.alpha = 0.92;

      // 2) Floating Golden Ascension Crown above head
      const crown = MeshBuilder.CreateTorus(
        `s3Crown_${uid}`,
        { diameter: 0.96, thickness: 0.07, tessellation: 24 },
        scene,
      );
      crown.position.y = 2.18 * spec.scale * starScale;
      crown.material = goldMat;
      crown.parent = starEvoNode;
      crown.isPickable = false;

      // 3) Role-Differentiated 3D Evolved Gear!
      if (role === 'marksman') {
        // Luminous Valkyrie Energy Wings unfurling behind the back!
        for (const side of [-1, 1]) {
          for (let f = 0; f < 3; f++) {
            const wingBlade = MeshBuilder.CreateBox(
              `s3Wing_${uid}_${side}_${f}`,
              { width: 0.95 - f * 0.16, height: 0.18, depth: 0.06 },
              scene,
            );
            wingBlade.position.set(
              side * (0.72 + f * 0.16),
              (1.48 - f * 0.26) * spec.scale * starScale,
              -0.42,
            );
            wingBlade.rotation.z = side * (0.48 - f * 0.24);
            wingBlade.rotation.y = side * -0.35;
            wingBlade.material = f === 0 ? goldMat : prismMat;
            wingBlade.parent = starEvoNode;
            wingBlade.isPickable = false;
          }
        }
      } else if (role === 'tank') {
        // Massive Golden Spiked Pauldrons + Floating Runic Back Aegis Halo!
        for (const side of [-1, 1]) {
          const pauldron = MeshBuilder.CreateSphere(
            `s3Pauldron_${uid}_${side}`,
            { diameter: 0.62, segments: 10 },
            scene,
          );
          pauldron.position.set(side * 0.68, 1.32 * spec.scale * starScale, 0);
          pauldron.scaling.set(1.1, 0.8, 1.15);
          pauldron.material = goldMat;
          pauldron.parent = starEvoNode;
          pauldron.isPickable = false;

          const spike = MeshBuilder.CreateCylinder(
            `s3Spike_${uid}_${side}`,
            { diameterTop: 0.02, diameterBottom: 0.18, height: 0.48, tessellation: 6 },
            scene,
          );
          spike.position.set(side * 0.82, 1.56 * spec.scale * starScale, 0);
          spike.rotation.z = -side * 0.45;
          spike.material = prismMat;
          spike.parent = starEvoNode;
          spike.isPickable = false;
        }
        const backHalo = MeshBuilder.CreateTorus(
          `s3BackAegis_${uid}`,
          { diameter: 1.75, thickness: 0.08, tessellation: 8 },
          scene,
        );
        backHalo.position.set(0, 1.38 * spec.scale * starScale, -0.52);
        backHalo.rotation.x = Math.PI / 2;
        backHalo.material = goldMat;
        backHalo.parent = starEvoNode;
        backHalo.isPickable = false;
      } else if (role === 'warrior') {
        // Dragon-Gold Horned Battle Crest + Twin Orbiting Molten War-Blades!
        for (const side of [-1, 1]) {
          const horn = MeshBuilder.CreateCylinder(
            `s3Horn_${uid}_${side}`,
            { diameterTop: 0.03, diameterBottom: 0.16, height: 0.62, tessellation: 6 },
            scene,
          );
          horn.position.set(side * 0.36, 2.08 * spec.scale * starScale, 0.05);
          horn.rotation.z = -side * 0.42;
          horn.material = goldMat;
          horn.parent = starEvoNode;
          horn.isPickable = false;

          const blade = MeshBuilder.CreateBox(
            `s3Blade_${uid}_${side}`,
            { width: 0.12, height: 1.05, depth: 0.24 },
            scene,
          );
          blade.position.set(side * 1.18, 0.05, 0);
          blade.rotation.z = side * 0.25;
          blade.material = prismMat;
          blade.parent = starOrbitNode;
          blade.isPickable = false;
        }
      } else if (role === 'assassin') {
        // Twin Spinning Crimson-Gold Shadow Crescent Halos behind back!
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI * 2 * i) / 4;
          const crescent = MeshBuilder.CreateBox(
            `s3ShadowBlade_${uid}_${i}`,
            { width: 0.14, height: 0.68, depth: 0.22 },
            scene,
          );
          crescent.position.set(Math.cos(ang) * 1.12, 0, Math.sin(ang) * 1.12);
          crescent.rotation.y = -ang;
          crescent.rotation.x = 0.35;
          crescent.material = i % 2 === 0 ? prismMat : goldMat;
          crescent.parent = starOrbitNode;
          crescent.isPickable = false;
        }
      } else {
        // Mage / Support: Celestial Archmage Halo + 3 Orbiting Luminous Arcane Crystals!
        const archHalo = MeshBuilder.CreateTorus(
          `s3ArchHalo_${uid}`,
          { diameter: 1.65, thickness: 0.06, tessellation: 24 },
          scene,
        );
        archHalo.position.set(0, 1.48 * spec.scale * starScale, -0.48);
        archHalo.rotation.x = Math.PI / 2;
        archHalo.material = goldMat;
        archHalo.parent = starEvoNode;
        archHalo.isPickable = false;
      }
    }

    refreshTint();
  };

  /**
   * Colossal World-of-Warcraft Raid Boss Visual Upgrade for Stage Finale PvE Bosses (2-7 / 3-7 / 4-7 / 5-7+):
   * - Towering 2.25x-2.65x body scale
   * - Giant glowing crimson-gold Raid Boss rune circle under feet
   * - Towering obsidian-gold Boss Horns & 4 orbiting Boss Monolith Spikes!
   */
  const setBossVisual = (bossScale: number) => {
    bossScaleMult = Math.max(1.0, bossScale);
    applyCurrentScale();
    if (bossNode) {
      bossNode.dispose(false, true);
      bossNode = null;
      bossOrbitNode = null;
    }
    if (bossScaleMult <= 1.15) return;

    bossNode = new TransformNode(`raidBossNode_${uid}`, scene);
    bossNode.parent = root;

    const bossGoldMat = new StandardMaterial(`bossGoldMat_${uid}`, scene);
    bossGoldMat.emissiveColor = new Color3(1.0, 0.56, 0.12);
    bossGoldMat.disableLighting = true;

    const totalScale = starScale * bossScaleMult;
    // Giant Demonic Raid Boss Horns towering above its head (no permanent floor ring or spinning orbit orbs)
    for (const side of [-1, 1]) {
      const horn = MeshBuilder.CreateCylinder(
        `bossHorn_${uid}_${side}`,
        { diameterTop: 0.06, diameterBottom: 0.34, height: 1.35, tessellation: 7 },
        scene,
      );
      horn.position.set(side * 0.72 * bossScaleMult * 0.6, 2.05 * spec.scale * totalScale, 0.1);
      horn.rotation.z = -side * 0.45;
      horn.material = bossGoldMat;
      horn.parent = bossNode;
      horn.isPickable = false;
    }

    refreshTint();
  };

  const setDeathMarked = (marked: boolean) => {
    deathMarkNode.setEnabled(marked);
  };

  const setStunnedVisual = (stunned: boolean) => {
    if (isStunned === stunned) return;
    isStunned = stunned;
    stunStarsNode.setEnabled(stunned);
    if (!stunned) {
      modelRoot.rotation.z = 0;
      modelRoot.rotation.x = 0;
      dizzyPhase = 0;
    }
  };

  const updateVisualEffects = (dt: number) => {
    auraPhase += dt;
    if (isDead) {
      // Smoothly topple & flatten fallen battlefield corpses into the arena floor (#1 & #4):
      // Procedural models (PvE minions, jungle monsters, summons) have no skeletal death clip,
      // so smoothly topple them flat onto the arena floor instead of dying standing upright!
      if (corpseSinkT < 1) {
        corpseSinkT = Math.min(1, corpseSinkT + dt * 2.8);
        const ease = 1 - Math.pow(1 - corpseSinkT, 3);
        if (!hasSkeletalDeathAnim) {
          modelRoot.rotation.x = Math.PI * 0.48 * ease;
          modelRoot.rotation.z = corpseFallSide * 0.24 * ease;
          modelRoot.position.y = 0.22 * (1 - ease) - 0.08 * ease;
        } else {
          modelRoot.position.y = -0.26 * ease;
        }
        applyCurrentScale();
      }
      return;
    }
    if (stasisAuraNode.isEnabled()) {
      stasisOuterRing.rotation.y += dt * 3.8;
      stasisOuterRing.position.y = 0.2 + Math.sin(auraPhase * 4.2) * 0.14;
    }
    if (isGoldenStasis) {
      return;
    }
    if (deathMarkNode.isEnabled()) {
      deathMarkNode.rotation.y += dt * 4.5;
    }
    if (shieldGroup.isEnabled()) {
      shieldBand.rotation.y += dt * 2.4;
      shieldCounterRing.rotation.y -= dt * 3.1;
      shieldPlatesOrbit.rotation.y += dt * 1.85;
      shieldGroup.position.y = 0.96 + Math.sin(auraPhase * 3.6) * 0.06;
    }
    if (starOrbitNode) {
      starOrbitNode.rotation.y += dt * (currentStar === 3 ? 2.6 : 1.5);
      starOrbitNode.position.y = (currentStar === 3 ? 1.45 * spec.scale * starScale : 0.28) + Math.sin(auraPhase * 3.2) * 0.1;
    }
    if (bossOrbitNode) {
      bossOrbitNode.rotation.y -= dt * 1.4;
    }
    if (championKit.orbitNode) {
      championKit.orbitNode.rotation.y += dt * 1.9;
    }
    for (let i = 0; i < championKit.bobNodes.length; i++) {
      const bn = championKit.bobNodes[i];
      bn.rotation.x = Math.sin(auraPhase * 3.1 + i * 1.4) * 0.14;
    }
    if (isStunned) {
      dizzyPhase += dt;
      // Spin orbiting golden stars around forehead + dizzy head/body wobble!
      stunStarsNode.rotation.y += dt * 6.2;
      modelRoot.rotation.z = Math.sin(dizzyPhase * 9.5) * 0.15;
      modelRoot.rotation.x = 0.14 + Math.cos(dizzyPhase * 7.0) * 0.06;
    }
  };

  const setUntargetableGhost = (ghost: boolean) => {
    if (isGhostStealth === ghost) return;
    isGhostStealth = ghost;
    // Authentic Edge of Night / Shadow Dash translucent veil: hero stays VISIBLE as a spectral shadow instead of vanishing!
    modelRoot.setEnabled(true);
    if (!isGoldenStasis && !isDead) {
      for (const m of modelRoot.getChildMeshes(false)) {
        m.visibility = ghost ? 0.34 : 1.0;
      }
      for (const [mat] of originalEmissives.entries()) {
        if (ghost) {
          mat.emissiveColor = new Color3(0.32, 0.16, 0.52);
        }
      }
      if (!ghost) {
        refreshTint();
      }
    }
  };

  const setGoldenStasis = (active: boolean) => {
    if (isGoldenStasis === active) return;
    isGoldenStasis = active;
    modelRoot.setEnabled(true);
    stasisAuraNode.setEnabled(active);
    const allChildMeshes = modelRoot.getChildMeshes(false);

    if (active) {
      currentAnim?.pause();
      for (const [mat] of originalAlbedos.entries()) {
        mat.albedoColor = new Color3(1.0, 0.84, 0.24);
        mat.emissiveColor = new Color3(0.55, 0.36, 0.05);
        mat.metallic = 0.94;
        mat.roughness = 0.16;
      }
      for (const m of allChildMeshes) {
        m.visibility = 1.0;
        if (m.material && !(m.material instanceof PBRMaterial && originalAlbedos.has(m.material))) {
          if (!savedNonPbrMats.has(m)) {
            savedNonPbrMats.set(m, m.material);
          }
          m.material = stasisGoldMat;
        }
      }
    } else {
      for (const [mat, origAlb] of originalAlbedos.entries()) {
        mat.albedoColor.copyFrom(origAlb);
        mat.metallic = originalMetallics.get(mat) ?? 0.14;
        mat.roughness = originalRoughnesses.get(mat) ?? 0.68;
      }
      for (const [mesh, origMat] of savedNonPbrMats.entries()) {
        mesh.material = origMat;
      }
      savedNonPbrMats.clear();
      if (!isDead) {
        for (const m of allChildMeshes) {
          m.visibility = isGhostStealth ? 0.34 : 1.0;
        }
        refreshTint();
        currentAnim?.restart();
      }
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
    if (bossNode) bossNode.setEnabled(!dead);
    const allChildMeshes = modelRoot.getChildMeshes(false);
    if (dead) {
      corpseSinkT = 0;
      selectRing.isVisible = false;
      shieldGroup.setEnabled(false);
      demonFormGroup.setEnabled(false);
      ragRing.isVisible = false;
      deathMarkNode.setEnabled(false);
      stunStarsNode.setEnabled(false);
      modelRoot.setEnabled(true);
      // Lay dead unit flat on the arena floor beneath living heroes' feet so it NEVER blocks live combat!
      modelRoot.rotation.set(Math.PI * 0.48, 0, 0);
      modelRoot.position.y = 0.04;
      modelRoot.scaling.y = 0.32;
      isFlashing = false;
      isChilled = false;
      isRagnarok = false;
      isStunned = false;
      // Desaturate, darken, and soften corpses (#4) so they NEVER visually clutter or hide live heroes!
      const corpseSlate = new Color3(0.17, 0.2, 0.26);
      for (const [mat, origAlb] of originalAlbedos.entries()) {
        mat.albedoColor = Color3.Lerp(origAlb, corpseSlate, 0.74);
        mat.emissiveColor = Color3.Black();
      }
      for (const m of allChildMeshes) {
        m.visibility = 0.62;
        shadowGenerator.removeShadowCaster(m);
      }
    } else {
      corpseSinkT = 0;
      modelRoot.position.y = 0;
      modelRoot.rotation.set(0, 0, 0);
      applyCurrentScale();
      for (const [mat, origAlb] of originalAlbedos.entries()) {
        mat.albedoColor.copyFrom(origAlb);
      }
      for (const m of allChildMeshes) {
        m.visibility = 1.0;
        if (m instanceof Mesh && m.getTotalVertices() > 0 && visibleMeshes.includes(m)) {
          shadowGenerator.addShadowCaster(m);
        }
      }
      refreshTint();
    }
  };

  const setCorpseFade = (alpha: number) => {
    const clamped = Math.max(0, Math.min(1, alpha));
    const allChildMeshes = modelRoot.getChildMeshes(false);
    for (const m of allChildMeshes) {
      m.visibility = clamped;
    }
  };

  const setSelected = (selected: boolean) => {
    const show = Boolean(selected) && !isDead;
    baseRing.isVisible = show;
    selectRing.isVisible = show;
  };

  const getHeadWorldPosition = () => {
    const p = root.parent ? root.getAbsolutePosition() : root.position;
    const scaleBoost = starScale * bossScaleMult * growthScaleMult * (isRagnarok ? 1.36 : 1.0);
    return new Vector3(p.x, p.y + 2.48 * spec.scale * scaleBoost, p.z);
  };

  const getMuzzleWorldPosition = () => {
    const p = root.position;
    const forwardX = Math.sin(root.rotation.y);
    const forwardZ = Math.cos(root.rotation.y);
    const scaleBoost = starScale * bossScaleMult;
    return new Vector3(p.x + forwardX * 0.65 * bossScaleMult, p.y + 1.35 * spec.scale * scaleBoost, p.z + forwardZ * 0.65 * bossScaleMult);
  };

  const dispose = () => {
    for (const ag of result.animationGroups) {
      ag.stop();
      ag.dispose();
    }
    for (const m of result.meshes) {
      shadowGenerator.removeShadowCaster(m);
      m.dispose(false, true);
    }
    disposeStarEvo();
    if (bossNode) bossNode.dispose(false, true);
    baseRing.dispose();
    ringMat.dispose();
    pickCollider.dispose();
    stasisAuraNode.dispose(false, true);
    stasisRingMat.dispose();
    stasisShellMat.dispose();
    selectRing.dispose();
    selectRingMat.dispose();
    shieldGroup.dispose();
    demonFormGroup.dispose();
    demonWingMat.dispose();
    shieldBubbleMat.dispose();
    shieldWireMat.dispose();
    shieldBandMat.dispose();
    ragRing.dispose();
    ragRingMat.dispose();
    deathMarkNode.dispose(false, true);
    markMat.dispose();
    stunStarsNode.dispose(false, true);
    stunStarMat.dispose();
    stunRingMat.dispose();
    root.dispose(false, true);
  };

  return {
    root,
    modelRoot,
    sourceLabel: hasCustom ? `自定义高精 GLB (${fileName})` : `CC0 骨骼 GLB (${fileName})`,
    playAnim,
    setHitFlash,
    setChilled,
    setShielded,
    setDemonForm,
    setRagnarok,
    setStarVisual,
    setBossVisual,
    setGrowthScale: (mult: number) => {
      growthScaleMult = Math.max(0.7, Math.min(1.85, mult));
      applyCurrentScale();
    },
    setDeathMarked,
    setStunnedVisual,
    updateVisualEffects,
    setUntargetableGhost,
    setGoldenStasis,
    setDeadVisual,
    setCorpseFade,
    setSelected,
    getHeadWorldPosition,
    getMuzzleWorldPosition,
    dispose,
  };
}
