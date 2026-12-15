import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  GlowLayer,
  HemisphericLight,
  Layer,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import {
  BENCH_SLOTS,
  BOARD_COLS,
  BOARD_ROWS,
  getBenchSlotWorld,
  getEnemyBenchSlotWorld,
  HEX_RADIUS,
  hexKey,
  hexToWorld,
  isPlayerHex,
} from './hexGrid';
import {
  createArenaFloorTexture,
  createHexTileTexture,
  createRuneRingTexture,
  createSoftParticleTexture,
} from './proceduralTextures';
import type { GamePhase, HexCoord } from './types';
import { buildArenaThemeProps } from './ArenaThemeProps';

export type ArenaThemeId =
  | 'starlight'
  | 'cyber'
  | 'emerald'
  | 'sakura'
  | 'volcano'
  | 'atlantis'
  | 'pirate'
  | 'spaceship'
  | 'celestial'
  | 'skycity'
  | 'undead'
  | 'castle';

export interface ArenaBuildResult {
  shadowGenerator: ShadowGenerator;
  glowLayer: GlowLayer;
  hexMeshes: Map<string, Mesh>;
  setArenaVisible: (visible: boolean) => void;
  setSkyVisible: (visible: boolean) => void;
  setHexVisibilityForPhase: (phase: GamePhase) => void;
  applyArenaTheme: (theme: ArenaThemeId) => void;
  highlightHex: (hex: HexCoord | null) => void;
  highlightBenchSlot: (slotIndex: number | null) => void;
  showAttackRangeRing: (centerX: number, centerZ: number, rangeHexes: number) => void;
  hideAttackRangeRing: () => void;
  setEnemyBenchVisible: (visible: boolean) => void;
  setInterestOrbs: (playerInterest: number, enemyInterest?: number) => void;
  setGlowEnabled: (enabled: boolean) => void;
  update: (dt: number) => void;
}

/**
 * Grand AAA Fantasy Starlight Convergence Arena matching the Lobby's Hextech Citadel grandeur:
 * - Panoramic painted aurora & floating waterfall archipelago backdrop (`/assets/arena-world-bg.jpg`)
 * - Multi-tiered carved obsidian-marble & brushed-gold floating sanctuary island with glowing crystal underside
 * - Towering North Celestial Runic Arch Gate with rotating golden arcane portal ring
 * - 4 Grand Corner Hextech Spire Monuments with levitating sapphire/gold obelisks & warm amber braziers
 * - Carved stone perimeter balustrades, stylized fantasy lantern-trees, & 4 orbiting satellite mini-islands
 * - Ornate gilded interest chalices (利息圣杯柱) with glowing faceted gold crystals
 * - 7x8 interactive hex grid + 9-slot carved gold-trimmed bench pedestals + dual starlight particle layers
 */
export function buildTftArena(scene: Scene, isMobile = false): ArenaBuildResult {
  // 1. Epic Painted Fantasy Panorama Backdrop (cache-busted v2 world URLs so every browser loads the 6 distinct worlds immediately!)
  const arenaWorldBg = new Layer('arenaWorldPanorama', '/assets/images/arenas/world_starlight_v2.jpg', scene, true);
  arenaWorldBg.layerMask = 0x0fffffff;
  const arenaBgTextures: Partial<Record<ArenaThemeId, Texture>> = {};
  if (arenaWorldBg.texture instanceof Texture) {
    arenaBgTextures.starlight = arenaWorldBg.texture;
  }
  const boardMatTextures: Partial<Record<ArenaThemeId, Texture>> = {};

  // 2. Crisp High-Contrast Stylized 3-Point Lighting (Zero Milky Fog Wash!)
  const hemiLight = new HemisphericLight('hemiLight', new Vector3(0.15, 1, 0.2), scene);
  hemiLight.intensity = 0.48;
  hemiLight.diffuse = new Color3(0.84, 0.91, 1.0);
  hemiLight.groundColor = new Color3(0.06, 0.1, 0.18);

  const keyLight = new DirectionalLight('keyLight', new Vector3(0.42, -0.82, 0.38).normalize(), scene);
  keyLight.position = new Vector3(-16, 28, -16);
  keyLight.intensity = 1.52;
  keyLight.diffuse = new Color3(1.0, 0.95, 0.88);
  keyLight.specular = new Color3(0.62, 0.6, 0.56);

  const rimLight = new DirectionalLight('rimLight', new Vector3(-0.35, -0.5, -0.8).normalize(), scene);
  rimLight.position = new Vector3(14, 16, 20);
  rimLight.intensity = 0.52;
  rimLight.diffuse = new Color3(0.45, 0.82, 1.0);

  const shadowGenerator = new ShadowGenerator(isMobile ? 512 : 1024, keyLight);
  shadowGenerator.usePercentageCloserFiltering = !isMobile;
  shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_LOW;
  shadowGenerator.bias = 0.0012;
  shadowGenerator.normalBias = 0.03;

  // Tight, controlled GlowLayer strictly for VFX/crystals on desktop (disabled on mobile to halve GPU heat!)
  const glowLayer = new GlowLayer('tftGlow', scene, {
    mainTextureFixedSize: isMobile ? 128 : 256,
    blurKernelSize: isMobile ? 8 : 14,
  });
  glowLayer.intensity = 0.24;
  if (isMobile) {
    glowLayer.isEnabled = false;
  }

  // 3. Grand Floating Combat Arena Sanctuary Root + Starlight-Exclusive Platform & Props Root
  const combatArenaRoot = new TransformNode('combatArenaRoot', scene);
  const starlightPropsRoot = new TransformNode('starlightPropsRoot', scene);
  starlightPropsRoot.parent = combatArenaRoot;

  // Shared High-Craft Matte Architectural Materials (Low specular glare for razor-sharp battlefield clarity)
  const floorTex = createArenaFloorTexture(scene);
  const deckMat = new PBRMaterial('arenaDeckMat', scene);
  deckMat.albedoTexture = floorTex;
  deckMat.roughness = 0.86;
  deckMat.metallic = 0.05;

  const marbleMat = new PBRMaterial('sanctuaryMarbleMat', scene);
  marbleMat.albedoColor = new Color3(0.14, 0.2, 0.32);
  marbleMat.metallic = 0.16;
  marbleMat.roughness = 0.68;

  const darkStoneMat = new PBRMaterial('sanctuaryDarkStoneMat', scene);
  darkStoneMat.albedoColor = new Color3(0.09, 0.14, 0.23);
  darkStoneMat.roughness = 0.84;
  darkStoneMat.metallic = 0.08;

  const goldMat = new PBRMaterial('goldTrimMat', scene);
  goldMat.albedoColor = new Color3(0.88, 0.7, 0.3);
  goldMat.emissiveColor = new Color3(0.04, 0.025, 0.0);
  goldMat.metallic = 0.78;
  goldMat.roughness = 0.34;

  const azureCrystalMat = new PBRMaterial('azureCrystalMat', scene);
  azureCrystalMat.albedoColor = new Color3(0.42, 0.88, 1.0);
  azureCrystalMat.emissiveColor = new Color3(0.16, 0.56, 0.92);
  azureCrystalMat.roughness = 0.14;
  azureCrystalMat.metallic = 0.25;

  const goldCrystalMat = new PBRMaterial('goldCrystalMat', scene);
  goldCrystalMat.albedoColor = new Color3(1.0, 0.84, 0.36);
  goldCrystalMat.emissiveColor = new Color3(0.75, 0.48, 0.06);
  goldCrystalMat.roughness = 0.16;
  goldCrystalMat.metallic = 0.38;

  const lanternGlowMat = new StandardMaterial('lanternGlowMat', scene);
  lanternGlowMat.emissiveColor = new Color3(1.0, 0.78, 0.32);
  lanternGlowMat.diffuseColor = new Color3(1.0, 0.9, 0.55);
  lanternGlowMat.disableLighting = true;

  // === MULTI-TIERED FLOATING ISLAND PLATFORM (Starlight-Exclusive Circular Disc — hidden on Volcano/Sakura/Cyber/Emerald/Atlantis!) ===
  const mainDeck = MeshBuilder.CreateCylinder(
    'arenaDeck',
    { diameterTop: 33.4, diameterBottom: 31.0, height: 1.25, tessellation: 24 },
    scene,
  );
  mainDeck.position.y = -0.63;
  mainDeck.material = deckMat;
  mainDeck.receiveShadows = true;
  mainDeck.isPickable = false;
  mainDeck.parent = starlightPropsRoot;

  // Stepped mid-tier stone collar & jagged floating cliff underside
  const midTier = MeshBuilder.CreateCylinder(
    'arenaMidTier',
    { diameterTop: 30.2, diameterBottom: 24.5, height: 1.8, tessellation: 16 },
    scene,
  );
  midTier.position.y = -2.1;
  midTier.material = marbleMat;
  midTier.isPickable = false;
  midTier.parent = starlightPropsRoot;

  const lowerCliff = MeshBuilder.CreateCylinder(
    'lowerCliff',
    { diameterTop: 24.0, diameterBottom: 8.5, height: 6.2, tessellation: 12 },
    scene,
  );
  lowerCliff.position.y = -5.8;
  lowerCliff.material = darkStoneMat;
  lowerCliff.isPickable = false;
  lowerCliff.parent = starlightPropsRoot;

  // Hanging arcane crystal stalactites under the floating island
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8 + 0.25;
    const r = 11.5 + (i % 2) * 2.4;
    const stal = MeshBuilder.CreateCylinder(
      `underCrystal_${i}`,
      { diameterTop: 0.95, diameterBottom: 0.08, height: 2.8 + (i % 3) * 0.9, tessellation: 5 },
      scene,
    );
    stal.position.set(Math.cos(a) * r, -3.2 - (i % 2) * 0.6, Math.sin(a) * r);
    stal.material = i % 2 === 0 ? azureCrystalMat : goldCrystalMat;
    stal.isPickable = false;
    stal.parent = starlightPropsRoot;
  }

  // Double Concentric Ornate Golden Rim Rings + Inlaid Arcane Courtyard Compass (Starlight-Exclusive!)
  const outerRim = MeshBuilder.CreateTorus('arenaGoldRim', { diameter: 33.3, thickness: 0.44, tessellation: 64 }, scene);
  outerRim.position.y = -0.02;
  outerRim.material = goldMat;
  outerRim.isPickable = false;
  outerRim.parent = starlightPropsRoot;

  const innerPromenadeRing = MeshBuilder.CreateTorus(
    'arenaInnerGoldRing',
    { diameter: 26.8, thickness: 0.16, tessellation: 56 },
    scene,
  );
  innerPromenadeRing.position.y = 0.02;
  innerPromenadeRing.material = goldMat;
  innerPromenadeRing.isPickable = false;
  innerPromenadeRing.parent = starlightPropsRoot;

  // Subtle inlaid arcane floor compass (Starlight-Exclusive — NEVER appears on other arena scenes!)
  const compassTex = createRuneRingTexture(scene, '#e6be58');
  const compassMat = new StandardMaterial('arenaCompassMat', scene);
  compassMat.diffuseTexture = compassTex;
  compassMat.emissiveTexture = compassTex;
  compassMat.opacityTexture = compassTex;
  compassMat.emissiveColor = new Color3(0.65, 0.52, 0.22);
  compassMat.disableLighting = true;
  compassMat.alpha = 0.16;
  compassMat.backFaceCulling = false;

  const arenaCompass = MeshBuilder.CreateGround('arenaFloorCompass', { width: 24.5, height: 24.5 }, scene);
  arenaCompass.position.y = 0.015;
  arenaCompass.material = compassMat;
  arenaCompass.isPickable = false;
  arenaCompass.parent = starlightPropsRoot;
  glowLayer.addExcludedMesh(arenaCompass);
  glowLayer.addExcludedMesh(mainDeck);
  glowLayer.addExcludedMesh(outerRim);
  glowLayer.addExcludedMesh(innerPromenadeRing);

  // Sculpted Recessed Battle Courtyard Frame with Richly Illustrated Per-Theme Battlefield Mat (NEVER a flat solid color!)
  const boardFrameMat = new PBRMaterial('boardFrameMat', scene);
  boardFrameMat.albedoColor = new Color3(0.08, 0.12, 0.2);
  boardFrameMat.metallic = 0.12;
  boardFrameMat.roughness = 0.86;

  const boardBase = MeshBuilder.CreateBox('boardBase', { width: 15.2, height: 0.16, depth: 14.3 }, scene);
  boardBase.position.set(0, -0.06, 0);
  boardBase.material = boardFrameMat;
  boardBase.receiveShadows = true;
  boardBase.isPickable = false;
  boardBase.parent = starlightPropsRoot;
  glowLayer.addExcludedMesh(boardBase);

  // Soft 512x512 Rounded-Courtyard Cosine Feather Opacity Mask so Mythic Arena terrain melts
  // organically into the painted 3D world backdrop with ZERO harsh rectangular box edges!
  const terrainFeatherMask = new DynamicTexture('terrainFeatherMask', 512, scene, false);
  terrainFeatherMask.hasAlpha = true;
  {
    const fCtx = terrainFeatherMask.getContext();
    const imgData = fCtx.getImageData(0, 0, 512, 512);
    const data = imgData.data;
    for (let y = 0; y < 512; y++) {
      const ny = (y / 511) * 2 - 1;
      for (let x = 0; x < 512; x++) {
        const nx = (x / 511) * 2 - 1;
        // Superellipse distance (p = 3.2): keeps inner battlefield + bench + interest chalices 100% crisp,
        // then smoothly feathers 0.64 -> 0.99 to 0 alpha into the surrounding world panorama!
        const d = Math.pow(Math.pow(Math.abs(nx), 3.2) + Math.pow(Math.abs(ny), 3.2), 1 / 3.2);
        let a = 1;
        if (d > 0.64) {
          const t = Math.min(1, (d - 0.64) / 0.35);
          a = 0.5 * (1 + Math.cos(Math.PI * t));
        }
        const idx = (y * 512 + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(a * 255);
      }
    }
    fCtx.putImageData(imgData, 0, 0);
    terrainFeatherMask.update();
  }

  const boardArtMat = new PBRMaterial('boardArtSurfaceMat', scene);
  const initBoardTex = new Texture('/assets/images/arenas/board_starlight_v2.jpg', scene, true, true);
  boardMatTextures.starlight = initBoardTex;
  boardArtMat.albedoTexture = initBoardTex;
  boardArtMat.albedoColor = new Color3(1, 1, 1);
  boardArtMat.roughness = 0.92;
  boardArtMat.metallic = 0.02;

  const boardArtPlane = MeshBuilder.CreateGround('boardArtSurface', { width: 15.1, height: 14.2 }, scene);
  boardArtPlane.position.set(0, 0.028, 0);
  boardArtPlane.material = boardArtMat;
  boardArtPlane.receiveShadows = true;
  boardArtPlane.isPickable = false;
  boardArtPlane.parent = combatArenaRoot;
  glowLayer.addExcludedMesh(boardArtPlane);

  // Golden border trim rails around the 7x8 combat courtyard (Starlight Sanctuary exclusive — Mythic Arenas blend seamlessly!)
  for (const sz of [-1, 1]) {
    const rail = MeshBuilder.CreateBox(`boardTrimZ_${sz}`, { width: 15.4, height: 0.09, depth: 0.16 }, scene);
    rail.position.set(0, 0.04, sz * 7.18);
    rail.material = goldMat;
    rail.isPickable = false;
    rail.parent = starlightPropsRoot;
    glowLayer.addExcludedMesh(rail);
  }
  for (const sx of [-1, 1]) {
    const rail = MeshBuilder.CreateBox(`boardTrimX_${sx}`, { width: 0.16, height: 0.09, depth: 14.4 }, scene);
    rail.position.set(sx * 7.64, 0.04, 0);
    rail.material = goldMat;
    rail.isPickable = false;
    rail.parent = starlightPropsRoot;
    glowLayer.addExcludedMesh(rail);
  }

  // Crisp center battlefront divider line
  const dividerMat = new StandardMaterial('dividerMat', scene);
  dividerMat.emissiveColor = new Color3(0.32, 0.78, 0.98);
  dividerMat.disableLighting = true;
  dividerMat.alpha = 0.48;

  const centerLine = MeshBuilder.CreateBox('centerLine', { width: 14.2, height: 0.025, depth: 0.06 }, scene);
  centerLine.position.set(0, 0.03, 0);
  centerLine.material = dividerMat;
  centerLine.isPickable = false;
  centerLine.parent = combatArenaRoot;
  glowLayer.addExcludedMesh(centerLine);

  // === 4. INTERACTIVE 7x8 POINTY-TOP HEX GRID (Matte-crafted, crisp, zero bloom haze!) ===
  const playerHexTex = createHexTileTexture(scene, true);
  const enemyHexTex = createHexTileTexture(scene, false);

  const playerHexMat = new PBRMaterial('playerHexMat', scene);
  playerHexMat.albedoTexture = playerHexTex;
  playerHexMat.roughness = 0.86;
  playerHexMat.metallic = 0.04;
  playerHexMat.emissiveColor = Color3.Black();

  const enemyHexMat = new PBRMaterial('enemyHexMat', scene);
  enemyHexMat.albedoTexture = enemyHexTex;
  enemyHexMat.roughness = 0.88;
  enemyHexMat.metallic = 0.04;
  enemyHexMat.emissiveColor = Color3.Black();

  const hoverHexMat = new PBRMaterial('hoverHexMat', scene);
  hoverHexMat.albedoTexture = playerHexTex;
  hoverHexMat.roughness = 0.45;
  hoverHexMat.metallic = 0.12;
  hoverHexMat.emissiveColor = new Color3(0.18, 0.65, 0.95);

  const hexMeshes = new Map<string, Mesh>();
  for (let row = 0; row < BOARD_ROWS; row++) {
    for (let col = 0; col < BOARD_COLS; col++) {
      const pos = hexToWorld(col, row);
      const isPlayer = isPlayerHex(row);
      const hex = MeshBuilder.CreateCylinder(
        `hex_${col}_${row}`,
        { diameter: HEX_RADIUS * 1.94, height: 0.06, tessellation: 6 },
        scene,
      );
      hex.rotation.y = Math.PI / 6;
      hex.position.set(pos.x, 0.04, pos.z);
      hex.material = isPlayer ? playerHexMat : enemyHexMat;
      hex.receiveShadows = true;
      hex.parent = combatArenaRoot;
      hex.metadata = { isHexTile: true, col, row, isPlayer };
      glowLayer.addExcludedMesh(hex);
      hexMeshes.set(hexKey(col, row), hex);
    }
  }

  // === 5. 9-SLOT CARVED BENCH PEDESTALS ===
  const benchMat = new PBRMaterial('benchMat', scene);
  benchMat.albedoColor = new Color3(0.17, 0.26, 0.39);
  benchMat.roughness = 0.82;
  benchMat.metallic = 0.12;

  const benchHoverMat = new PBRMaterial('benchHoverMat', scene);
  benchHoverMat.albedoColor = new Color3(0.32, 0.7, 0.96);
  benchHoverMat.emissiveColor = new Color3(0.18, 0.56, 0.88);
  benchHoverMat.roughness = 0.4;

  const benchMeshes: Mesh[] = [];
  for (let i = 0; i < BENCH_SLOTS; i++) {
    const pos = getBenchSlotWorld(i);
    const slot = MeshBuilder.CreateBox(`benchSlot_${i}`, { width: 1.24, height: 0.14, depth: 1.24 }, scene);
    slot.position.set(pos.x, 0.06, pos.z);
    slot.material = benchMat;
    slot.receiveShadows = true;
    slot.isPickable = false;
    glowLayer.addExcludedMesh(slot);
    slot.parent = combatArenaRoot;
    benchMeshes.push(slot);

    const trim = MeshBuilder.CreateBox(`benchTrim_${i}`, { width: 1.32, height: 0.04, depth: 1.32 }, scene);
    trim.position.set(pos.x, 0.02, pos.z);
    trim.material = goldMat;
    trim.isPickable = false;
    trim.parent = combatArenaRoot;
  }

  // === 5B. MIRRORED OPPONENT 9-SLOT BENCH PEDESTALS (Visible along far edge during PvP!) ===
  const enemyBenchRoot = new TransformNode('enemyBenchRoot', scene);
  enemyBenchRoot.parent = combatArenaRoot;
  enemyBenchRoot.setEnabled(false);

  const enemyBenchMat = new PBRMaterial('enemyBenchMat', scene);
  enemyBenchMat.albedoColor = new Color3(0.26, 0.16, 0.24);
  enemyBenchMat.roughness = 0.82;
  enemyBenchMat.metallic = 0.14;

  for (let i = 0; i < BENCH_SLOTS; i++) {
    const pos = getEnemyBenchSlotWorld(i);
    const slot = MeshBuilder.CreateBox(`enemyBenchSlot_${i}`, { width: 1.24, height: 0.14, depth: 1.24 }, scene);
    slot.position.set(pos.x, 0.06, pos.z);
    slot.material = enemyBenchMat;
    slot.receiveShadows = true;
    slot.isPickable = false;
    glowLayer.addExcludedMesh(slot);
    slot.parent = enemyBenchRoot;

    const trim = MeshBuilder.CreateBox(`enemyBenchTrim_${i}`, { width: 1.32, height: 0.04, depth: 1.32 }, scene);
    trim.position.set(pos.x, 0.02, pos.z);
    trim.material = goldMat;
    trim.isPickable = false;
    trim.parent = enemyBenchRoot;
  }

  // === 6. ORNATE GILDED INTEREST CHALICE PILLARS (利息圣杯柱) ===
  const playerInterestOrbs: Mesh[] = [];
  const enemyInterestOrbs: Mesh[] = [];

  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = side * 10.6;
      const z = -4.2 + i * 2.1;

      const plinth = MeshBuilder.CreateCylinder(
        `intPlinth_${side}_${i}`,
        { diameterTop: 0.86, diameterBottom: 1.08, height: 0.56, tessellation: 8 },
        scene,
      );
      plinth.position.set(x, 0.28, z);
      plinth.material = marbleMat;
      plinth.receiveShadows = true;
      plinth.isPickable = false;
      plinth.parent = combatArenaRoot;
      shadowGenerator.addShadowCaster(plinth);

      const collar = MeshBuilder.CreateTorus(
        `intCollar_${side}_${i}`,
        { diameter: 0.88, thickness: 0.08, tessellation: 16 },
        scene,
      );
      collar.position.set(x, 0.56, z);
      collar.material = goldMat;
      collar.isPickable = false;
      collar.parent = combatArenaRoot;

      const orb = MeshBuilder.CreatePolyhedron(`interestOrb_${side}_${i}`, { type: 1, size: 0.3 }, scene);
      orb.position.set(x, 0.96, z);
      orb.scaling.set(0.85, 1.25, 0.85);
      orb.material = goldCrystalMat;
      orb.isPickable = false;
      orb.parent = combatArenaRoot;

      if (side === -1) playerInterestOrbs.push(orb);
      else enemyInterestOrbs.push(orb);
    }
  }

  // === 7. TOWERING NORTH CELESTIAL RUNIC ARCH GATE (Parented under starlightPropsRoot for modular full-scene switching!) ===
  const archRoot = new TransformNode('northRunicArchRoot', scene);
  archRoot.position.set(0, 0, 14.6);
  archRoot.parent = starlightPropsRoot;

  for (const side of [-1, 1]) {
    const colBase = MeshBuilder.CreateBox(`archBase_${side}`, { width: 1.9, height: 1.1, depth: 1.9 }, scene);
    colBase.position.set(side * 4.4, 0.55, 0);
    colBase.material = marbleMat;
    colBase.isPickable = false;
    colBase.parent = archRoot;
    shadowGenerator.addShadowCaster(colBase);

    const colPillar = MeshBuilder.CreateBox(`archPillar_${side}`, { width: 1.25, height: 6.4, depth: 1.25 }, scene);
    colPillar.position.set(side * 4.4, 4.1, 0);
    colPillar.material = marbleMat;
    colPillar.isPickable = false;
    colPillar.parent = archRoot;
    shadowGenerator.addShadowCaster(colPillar);

    const goldStrip = MeshBuilder.CreateBox(`archGold_${side}`, { width: 0.24, height: 5.8, depth: 1.32 }, scene);
    goldStrip.position.set(side * 4.4, 4.1, 0);
    goldStrip.material = goldMat;
    goldStrip.isPickable = false;
    goldStrip.parent = archRoot;

    const coreCrystal = MeshBuilder.CreatePolyhedron(`archCore_${side}`, { type: 1, size: 0.52 }, scene);
    coreCrystal.position.set(side * 4.4, 2.2, -0.68);
    coreCrystal.scaling.set(0.65, 1.8, 0.65);
    coreCrystal.material = azureCrystalMat;
    coreCrystal.isPickable = false;
    coreCrystal.parent = archRoot;
  }

  // Curved Arch Span + Glowing Keystone Crystal + Rotating Portal Seal
  const archSpan = MeshBuilder.CreateTorus(
    'northArchSpan',
    { diameter: 8.8, thickness: 0.92, tessellation: 32 },
    scene,
  );
  archSpan.position.set(0, 7.1, 0);
  archSpan.rotation.x = Math.PI * 0.5;
  archSpan.scaling.set(1, 1, 0.86);
  archSpan.material = marbleMat;
  archSpan.isPickable = false;
  archSpan.parent = archRoot;

  const archGoldTrim = MeshBuilder.CreateTorus(
    'northArchGold',
    { diameter: 9.0, thickness: 0.22, tessellation: 36 },
    scene,
  );
  archGoldTrim.position.set(0, 7.1, -0.35);
  archGoldTrim.rotation.x = Math.PI * 0.5;
  archGoldTrim.scaling.set(1, 1, 0.86);
  archGoldTrim.material = goldMat;
  archGoldTrim.isPickable = false;
  archGoldTrim.parent = archRoot;

  const keystone = MeshBuilder.CreatePolyhedron('archKeystone', { type: 1, size: 0.72 }, scene);
  keystone.position.set(0, 10.9, -0.35);
  keystone.scaling.set(0.7, 1.5, 0.7);
  keystone.material = azureCrystalMat;
  keystone.isPickable = false;
  keystone.parent = archRoot;

  const portalTex = createRuneRingTexture(scene, '#60e6ff');
  const portalMat = new StandardMaterial('archPortalMat', scene);
  portalMat.diffuseTexture = portalTex;
  portalMat.emissiveTexture = portalTex;
  portalMat.opacityTexture = portalTex;
  portalMat.emissiveColor = new Color3(0.42, 0.9, 1.0);
  portalMat.disableLighting = true;
  portalMat.alpha = 0.55;
  portalMat.backFaceCulling = false;

  const archPortalDisc = MeshBuilder.CreatePlane('archPortalSeal', { size: 6.8 }, scene);
  archPortalDisc.position.set(0, 5.4, 0);
  archPortalDisc.material = portalMat;
  archPortalDisc.isPickable = false;
  archPortalDisc.parent = archRoot;

  // === 8. 4 GRAND CORNER HEXTECH SPIRE MONUMENTS + AMBER LANTERN BRAZIERS ===
  const floatingSpireCrystals: Array<{ mesh: Mesh; baseY: number; phase: number }> = [];
  const cornerCoords: Array<[number, number, boolean]> = [
    [-12.2, 9.8, true],
    [12.2, 9.8, false],
    [-13.4, -7.2, false],
    [13.4, -7.2, true],
  ];

  cornerCoords.forEach(([x, z, isGold], idx) => {
    const pedestal = MeshBuilder.CreateCylinder(
      `cornerPed_${idx}`,
      { diameterTop: 2.1, diameterBottom: 2.6, height: 1.2, tessellation: 8 },
      scene,
    );
    pedestal.position.set(x, 0.6, z);
    pedestal.material = marbleMat;
    pedestal.isPickable = false;
    pedestal.parent = starlightPropsRoot;
    shadowGenerator.addShadowCaster(pedestal);

    const pedGold = MeshBuilder.CreateTorus(`cornerPedGold_${idx}`, { diameter: 2.25, thickness: 0.14, tessellation: 20 }, scene);
    pedGold.position.set(x, 1.2, z);
    pedGold.material = goldMat;
    pedGold.isPickable = false;
    pedGold.parent = starlightPropsRoot;

    // Tall levitating Hextech Obelisk Crystal!
    const obelisk = MeshBuilder.CreatePolyhedron(`cornerObelisk_${idx}`, { type: 1, size: 1.05 }, scene);
    const baseY = 3.5;
    obelisk.position.set(x, baseY, z);
    obelisk.scaling.set(0.62, 2.25, 0.62);
    obelisk.material = isGold ? goldCrystalMat : azureCrystalMat;
    obelisk.isPickable = false;
    obelisk.parent = starlightPropsRoot;
    shadowGenerator.addShadowCaster(obelisk);
    floatingSpireCrystals.push({ mesh: obelisk, baseY, phase: idx * 1.5 });

    // Orbiting gold bracket ring around crystal
    const ring = MeshBuilder.CreateTorus(`cornerRing_${idx}`, { diameter: 2.0, thickness: 0.08, tessellation: 20 }, scene);
    ring.position.set(x, 2.6, z);
    ring.rotation.x = 0.25;
    ring.material = goldMat;
    ring.isPickable = false;
    ring.parent = starlightPropsRoot;
  });

  // === 9. CARVED PERIMETER BALUSTRADES & WARM AMBER LANTERN POSTS ===
  const lanternAngles = [0.22, 0.65, 1.15, 2.0, 2.48, 2.92, -0.35, -2.79];
  lanternAngles.forEach((ang, idx) => {
    const r = 15.6;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;

    const post = MeshBuilder.CreateCylinder(
      `lanternPost_${idx}`,
      { diameterTop: 0.42, diameterBottom: 0.62, height: 1.65, tessellation: 6 },
      scene,
    );
    post.position.set(x, 0.82, z);
    post.material = marbleMat;
    post.isPickable = false;
    post.parent = starlightPropsRoot;
    shadowGenerator.addShadowCaster(post);

    const lamp = MeshBuilder.CreateBox(`lanternCore_${idx}`, { width: 0.44, height: 0.56, depth: 0.44 }, scene);
    lamp.position.set(x, 1.92, z);
    lamp.material = lanternGlowMat;
    lamp.isPickable = false;
    lamp.parent = starlightPropsRoot;

    const cap = MeshBuilder.CreateCylinder(
      `lanternCap_${idx}`,
      { diameterTop: 0.06, diameterBottom: 0.68, height: 0.34, tessellation: 4 },
      scene,
    );
    cap.position.set(x, 2.36, z);
    cap.material = goldMat;
    cap.isPickable = false;
    cap.parent = starlightPropsRoot;
  });

  // === 10. STYLIZED FANTASY SANCTUARY TREES WITH LUMINOUS LANTERN BLOSSOMS ===
  const trunkMat = new PBRMaterial('sanctuaryTrunkMat', scene);
  trunkMat.albedoColor = new Color3(0.22, 0.16, 0.14);
  trunkMat.roughness = 0.86;

  const canopyMat = new PBRMaterial('sanctuaryCanopyMat', scene);
  canopyMat.albedoColor = new Color3(0.11, 0.42, 0.46);
  canopyMat.emissiveColor = new Color3(0.01, 0.08, 0.1);
  canopyMat.roughness = 0.66;

  const treeSpots: Array<[number, number, number]> = [
    [-9.2, 12.6, 1.05],
    [9.2, 12.6, 1.05],
    [-14.6, 2.6, 1.15],
    [14.6, 2.6, 1.15],
    [-13.8, -10.8, 0.95],
    [13.8, -10.8, 0.95],
  ];

  treeSpots.forEach(([x, z, s], idx) => {
    const tRoot = new TransformNode(`fantasyTree_${idx}`, scene);
    tRoot.position.set(x, 0, z);
    tRoot.scaling.setAll(s);
    tRoot.parent = starlightPropsRoot;

    const trunk = MeshBuilder.CreateCylinder(`fTrunk_${idx}`, { diameterTop: 0.28, diameterBottom: 0.56, height: 2.3, tessellation: 7 }, scene);
    trunk.position.y = 1.15;
    trunk.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.12;
    trunk.material = trunkMat;
    trunk.isPickable = false;
    trunk.parent = tRoot;
    shadowGenerator.addShadowCaster(trunk);

    const puffs: Array<[number, number, number, number]> = [
      [0, 2.7, 0, 2.1],
      [-0.75, 2.25, 0.4, 1.45],
      [0.8, 2.35, -0.35, 1.5],
      [0.15, 3.4, 0.15, 1.35],
    ];
    puffs.forEach(([px, py, pz, d], pIdx) => {
      const puff = MeshBuilder.CreateSphere(`fPuff_${idx}_${pIdx}`, { diameterX: d, diameterY: d * 0.72, diameterZ: d, segments: 10 }, scene);
      puff.position.set(px, py, pz);
      puff.material = canopyMat;
      puff.isPickable = false;
      puff.parent = tRoot;
      shadowGenerator.addShadowCaster(puff);
    });

    // Warm glowing fairy-lantern blossoms nestled in the branches
    for (let b = 0; b < 3; b++) {
      const ba = b * 2.1 + idx;
      const fruit = MeshBuilder.CreateSphere(`fBlossom_${idx}_${b}`, { diameter: 0.22, segments: 6 }, scene);
      fruit.position.set(Math.cos(ba) * 0.85, 2.35 + (b % 2) * 0.55, Math.sin(ba) * 0.85);
      fruit.material = lanternGlowMat;
      fruit.isPickable = false;
      fruit.parent = tRoot;
    }
  });

  // === 11. 4 SATELLITE FLOATING MINI-ISLANDS IN THE AURORA ABYSS ===
  const satelliteIslands: Array<{ node: TransformNode; baseY: number; phase: number }> = [];
  const satCoords: Array<[number, number, number, number]> = [
    [-22.5, 2.2, 11.5, 1.15],
    [22.5, 2.6, 11.0, 1.1],
    [-23.0, -0.6, -4.5, 0.92],
    [23.0, -0.4, -4.5, 0.95],
  ];

  satCoords.forEach(([x, y, z, scale], idx) => {
    const sat = new TransformNode(`satIsland_${idx}`, scene);
    sat.position.set(x, y, z);
    sat.scaling.setAll(scale);
    sat.parent = starlightPropsRoot;

    const top = MeshBuilder.CreateCylinder(`satTop_${idx}`, { diameterTop: 4.8, diameterBottom: 3.9, height: 0.85, tessellation: 8 }, scene);
    top.material = marbleMat;
    top.isPickable = false;
    top.parent = sat;

    const rim = MeshBuilder.CreateTorus(`satRim_${idx}`, { diameter: 4.85, thickness: 0.14, tessellation: 24 }, scene);
    rim.position.y = 0.42;
    rim.material = goldMat;
    rim.isPickable = false;
    rim.parent = sat;

    const rock = MeshBuilder.CreateCylinder(`satRock_${idx}`, { diameterTop: 3.7, diameterBottom: 0.5, height: 3.6, tessellation: 6 }, scene);
    rock.position.y = -2.1;
    rock.material = darkStoneMat;
    rock.isPickable = false;
    rock.parent = sat;

    const crystal = MeshBuilder.CreatePolyhedron(`satCry_${idx}`, { type: 1, size: 0.9 }, scene);
    crystal.position.y = 2.3;
    crystal.scaling.set(0.65, 2.1, 0.65);
    crystal.material = idx % 2 === 0 ? azureCrystalMat : goldCrystalMat;
    crystal.isPickable = false;
    crystal.parent = sat;

    satelliteIslands.push({ node: sat, baseY: y, phase: idx * 1.4 });
  });

  // Modular 3D Bespoke Setpieces for ALL 5 Premium Purchasable Arenas (Volcano / Sakura / Cyber / Emerald / Atlantis!)
  const themeProps = buildArenaThemeProps(scene, combatArenaRoot, starlightPropsRoot);

  // === 12. SUBTLE AMBIENT STARLIGHT MOTES (Kept sparse & around perimeter so battlefield stays crystal clear!) ===
  const ambientParticles = new ParticleSystem('ambientStarlightMotes', 70, scene);
  ambientParticles.particleTexture = createSoftParticleTexture(scene);
  ambientParticles.emitter = new Vector3(0, 0.8, 0);
  ambientParticles.minEmitBox = new Vector3(-16, 0, -13);
  ambientParticles.maxEmitBox = new Vector3(16, 5.0, 13);
  ambientParticles.color1 = new Color4(1.0, 0.88, 0.48, 0.28);
  ambientParticles.color2 = new Color4(0.48, 0.9, 1.0, 0.22);
  ambientParticles.colorDead = new Color4(0.45, 0.85, 1.0, 0.0);
  ambientParticles.minSize = 0.06;
  ambientParticles.maxSize = 0.14;
  ambientParticles.minLifeTime = 2.8;
  ambientParticles.maxLifeTime = 5.0;
  ambientParticles.emitRate = 12;
  ambientParticles.direction1 = new Vector3(-0.22, 0.45, -0.18);
  ambientParticles.direction2 = new Vector3(0.22, 0.95, 0.18);
  ambientParticles.minEmitPower = 0.35;
  ambientParticles.maxEmitPower = 0.85;
  ambientParticles.start();

  // Phase hex visibility + hover highlight helpers
  let currentHoveredKey: string | null = null;
  let elapsed = 0;

  const setHexVisibilityForPhase = (phase: GamePhase) => {
    const isPrep = phase === 'prep';
    playerHexMat.alpha = isPrep ? 0.92 : 0;
    enemyHexMat.alpha = isPrep ? 0.5 : 0;
    dividerMat.alpha = isPrep ? 0.65 : 0;
    centerLine.isVisible = isPrep;
    for (const mesh of hexMeshes.values()) {
      mesh.isVisible = isPrep;
    }
  };

  const WORLD_BG_URLS: Record<ArenaThemeId, string> = {
    starlight: '/assets/images/arenas/world_starlight_v2.jpg',
    volcano: '/assets/images/arenas/world_volcano_v3.jpg',
    sakura: '/assets/images/arenas/world_sakura_v3.jpg',
    cyber: '/assets/images/arenas/world_cyber_v3.jpg',
    emerald: '/assets/images/arenas/world_emerald_v3.jpg',
    atlantis: '/assets/images/arenas/world_atlantis_v3.jpg',
    pirate: '/assets/images/arenas/world_pirate_v4.jpg',
    spaceship: '/assets/images/arenas/world_spaceship_v4.jpg',
    celestial: '/assets/images/arenas/world_celestial_v4.jpg',
    skycity: '/assets/images/arenas/world_skycity_v4.jpg',
    undead: '/assets/images/arenas/world_undead_v4.jpg',
    castle: '/assets/images/arenas/world_castle_v4.jpg',
  };

  const BOARD_MAT_URLS: Record<ArenaThemeId, string> = {
    starlight: '/assets/images/arenas/board_starlight_v2.jpg',
    volcano: '/assets/images/arenas/arena_map_volcano_v5.jpg',
    sakura: '/assets/images/arenas/arena_map_sakura_v5.jpg',
    cyber: '/assets/images/arenas/arena_map_cyber_v5.jpg',
    emerald: '/assets/images/arenas/arena_map_emerald_v5.jpg',
    atlantis: '/assets/images/arenas/arena_map_atlantis_v5.jpg',
    pirate: '/assets/images/arenas/arena_map_pirate_v5.jpg',
    spaceship: '/assets/images/arenas/arena_map_spaceship_v5.jpg',
    celestial: '/assets/images/arenas/arena_map_celestial_v5.jpg',
    skycity: '/assets/images/arenas/arena_map_skycity_v5.jpg',
    undead: '/assets/images/arenas/arena_map_undead_v5.jpg',
    castle: '/assets/images/arenas/arena_map_castle_v5.jpg',
  };

  const THEME_PALETTES: Record<
    ArenaThemeId,
    {
      clear: Color4;
      ambient: Color3;
      hemi: Color3;
      key: Color3;
      rim: Color3;
      boardFrame: Color3;
      gold: Color3;
      azure: Color3;
      azureEmissive: Color3;
      goldCrystal: Color3;
      goldCrystalEmissive: Color3;
      p1: Color4;
      p2: Color4;
    }
  > = {
    starlight: {
      clear: new Color4(0.03, 0.05, 0.11, 1),
      ambient: new Color3(0.08, 0.12, 0.22),
      hemi: new Color3(0.84, 0.91, 1.0),
      key: new Color3(1.0, 0.95, 0.88),
      rim: new Color3(0.45, 0.82, 1.0),
      boardFrame: new Color3(0.08, 0.12, 0.2),
      gold: new Color3(0.88, 0.7, 0.3),
      azure: new Color3(0.42, 0.88, 1.0),
      azureEmissive: new Color3(0.16, 0.56, 0.92),
      goldCrystal: new Color3(1.0, 0.84, 0.36),
      goldCrystalEmissive: new Color3(0.75, 0.48, 0.06),
      p1: new Color4(1.0, 0.88, 0.48, 0.28),
      p2: new Color4(0.48, 0.9, 1.0, 0.22),
    },
    volcano: {
      clear: new Color4(0.09, 0.03, 0.02, 1),
      ambient: new Color3(0.18, 0.07, 0.04),
      hemi: new Color3(1.0, 0.82, 0.7),
      key: new Color3(1.0, 0.88, 0.72),
      rim: new Color3(1.0, 0.44, 0.14),
      boardFrame: new Color3(0.14, 0.06, 0.04),
      gold: new Color3(0.92, 0.54, 0.2),
      azure: new Color3(1.0, 0.56, 0.16),
      azureEmissive: new Color3(0.85, 0.26, 0.04),
      goldCrystal: new Color3(1.0, 0.78, 0.28),
      goldCrystalEmissive: new Color3(0.9, 0.42, 0.06),
      p1: new Color4(1.0, 0.52, 0.14, 0.36),
      p2: new Color4(1.0, 0.82, 0.34, 0.26),
    },
    sakura: {
      clear: new Color4(0.09, 0.04, 0.1, 1),
      ambient: new Color3(0.15, 0.08, 0.14),
      hemi: new Color3(1.0, 0.86, 0.94),
      key: new Color3(1.0, 0.92, 0.9),
      rim: new Color3(0.96, 0.58, 0.84),
      boardFrame: new Color3(0.16, 0.07, 0.1),
      gold: new Color3(0.94, 0.76, 0.42),
      azure: new Color3(1.0, 0.68, 0.86),
      azureEmissive: new Color3(0.75, 0.32, 0.56),
      goldCrystal: new Color3(1.0, 0.88, 0.56),
      goldCrystalEmissive: new Color3(0.76, 0.48, 0.18),
      p1: new Color4(1.0, 0.72, 0.88, 0.34),
      p2: new Color4(1.0, 0.9, 0.62, 0.24),
    },
    cyber: {
      clear: new Color4(0.03, 0.04, 0.1, 1),
      ambient: new Color3(0.08, 0.08, 0.18),
      hemi: new Color3(0.76, 0.88, 1.0),
      key: new Color3(0.92, 0.96, 1.0),
      rim: new Color3(0.92, 0.36, 0.84),
      boardFrame: new Color3(0.05, 0.07, 0.12),
      gold: new Color3(0.24, 0.88, 1.0),
      azure: new Color3(0.18, 0.94, 1.0),
      azureEmissive: new Color3(0.08, 0.62, 0.88),
      goldCrystal: new Color3(0.96, 0.42, 0.86),
      goldCrystalEmissive: new Color3(0.74, 0.18, 0.64),
      p1: new Color4(0.18, 0.92, 1.0, 0.34),
      p2: new Color4(0.96, 0.42, 0.86, 0.28),
    },
    emerald: {
      clear: new Color4(0.02, 0.08, 0.06, 1),
      ambient: new Color3(0.06, 0.15, 0.1),
      hemi: new Color3(0.84, 1.0, 0.88),
      key: new Color3(0.98, 0.98, 0.84),
      rim: new Color3(0.32, 0.92, 0.62),
      boardFrame: new Color3(0.05, 0.12, 0.08),
      gold: new Color3(0.86, 0.74, 0.36),
      azure: new Color3(0.34, 0.96, 0.66),
      azureEmissive: new Color3(0.12, 0.68, 0.42),
      goldCrystal: new Color3(0.86, 0.96, 0.48),
      goldCrystalEmissive: new Color3(0.52, 0.68, 0.14),
      p1: new Color4(0.36, 0.98, 0.68, 0.34),
      p2: new Color4(0.92, 0.98, 0.56, 0.24),
    },
    atlantis: {
      clear: new Color4(0.02, 0.07, 0.12, 1),
      ambient: new Color3(0.05, 0.14, 0.2),
      hemi: new Color3(0.76, 0.95, 1.0),
      key: new Color3(0.88, 0.98, 1.0),
      rim: new Color3(0.24, 0.86, 1.0),
      boardFrame: new Color3(0.04, 0.11, 0.16),
      gold: new Color3(0.84, 0.74, 0.44),
      azure: new Color3(0.32, 0.92, 1.0),
      azureEmissive: new Color3(0.12, 0.62, 0.88),
      goldCrystal: new Color3(0.94, 0.86, 0.56),
      goldCrystalEmissive: new Color3(0.66, 0.54, 0.2),
      p1: new Color4(0.38, 0.94, 1.0, 0.34),
      p2: new Color4(0.84, 0.96, 1.0, 0.26),
    },
    pirate: {
      clear: new Color4(0.06, 0.05, 0.04, 1),
      ambient: new Color3(0.14, 0.1, 0.06),
      hemi: new Color3(1.0, 0.9, 0.76),
      key: new Color3(1.0, 0.92, 0.74),
      rim: new Color3(0.34, 0.84, 0.94),
      boardFrame: new Color3(0.15, 0.09, 0.05),
      gold: new Color3(0.92, 0.72, 0.28),
      azure: new Color3(0.28, 0.86, 0.92),
      azureEmissive: new Color3(0.1, 0.52, 0.64),
      goldCrystal: new Color3(1.0, 0.82, 0.32),
      goldCrystalEmissive: new Color3(0.76, 0.48, 0.08),
      p1: new Color4(1.0, 0.84, 0.42, 0.3),
      p2: new Color4(0.45, 0.9, 0.96, 0.22),
    },
    spaceship: {
      clear: new Color4(0.02, 0.04, 0.1, 1),
      ambient: new Color3(0.06, 0.1, 0.18),
      hemi: new Color3(0.78, 0.9, 1.0),
      key: new Color3(0.9, 0.96, 1.0),
      rim: new Color3(0.38, 0.78, 1.0),
      boardFrame: new Color3(0.07, 0.09, 0.14),
      gold: new Color3(0.42, 0.86, 1.0),
      azure: new Color3(0.32, 0.92, 1.0),
      azureEmissive: new Color3(0.14, 0.62, 0.96),
      goldCrystal: new Color3(0.76, 0.58, 1.0),
      goldCrystalEmissive: new Color3(0.46, 0.24, 0.86),
      p1: new Color4(0.36, 0.88, 1.0, 0.32),
      p2: new Color4(0.76, 0.58, 1.0, 0.24),
    },
    celestial: {
      clear: new Color4(0.06, 0.08, 0.12, 1),
      ambient: new Color3(0.12, 0.15, 0.18),
      hemi: new Color3(0.98, 0.96, 0.88),
      key: new Color3(1.0, 0.96, 0.84),
      rim: new Color3(0.45, 0.92, 0.84),
      boardFrame: new Color3(0.12, 0.16, 0.16),
      gold: new Color3(0.96, 0.82, 0.42),
      azure: new Color3(0.48, 0.96, 0.86),
      azureEmissive: new Color3(0.18, 0.66, 0.56),
      goldCrystal: new Color3(1.0, 0.9, 0.52),
      goldCrystalEmissive: new Color3(0.76, 0.58, 0.14),
      p1: new Color4(1.0, 0.92, 0.56, 0.3),
      p2: new Color4(0.56, 0.98, 0.88, 0.24),
    },
    skycity: {
      clear: new Color4(0.07, 0.12, 0.2, 1),
      ambient: new Color3(0.12, 0.18, 0.24),
      hemi: new Color3(0.94, 0.98, 1.0),
      key: new Color3(1.0, 0.97, 0.88),
      rim: new Color3(0.56, 0.88, 1.0),
      boardFrame: new Color3(0.16, 0.18, 0.16),
      gold: new Color3(0.92, 0.78, 0.42),
      azure: new Color3(0.52, 0.9, 1.0),
      azureEmissive: new Color3(0.22, 0.62, 0.88),
      goldCrystal: new Color3(1.0, 0.9, 0.48),
      goldCrystalEmissive: new Color3(0.72, 0.54, 0.14),
      p1: new Color4(1.0, 0.96, 0.76, 0.28),
      p2: new Color4(0.62, 0.92, 1.0, 0.24),
    },
    undead: {
      clear: new Color4(0.02, 0.05, 0.06, 1),
      ambient: new Color3(0.05, 0.12, 0.11),
      hemi: new Color3(0.72, 0.96, 0.88),
      key: new Color3(0.82, 0.94, 0.9),
      rim: new Color3(0.24, 0.94, 0.72),
      boardFrame: new Color3(0.06, 0.09, 0.09),
      gold: new Color3(0.32, 0.88, 0.7),
      azure: new Color3(0.28, 0.96, 0.74),
      azureEmissive: new Color3(0.08, 0.66, 0.48),
      goldCrystal: new Color3(0.56, 1.0, 0.82),
      goldCrystalEmissive: new Color3(0.16, 0.72, 0.52),
      p1: new Color4(0.32, 0.98, 0.76, 0.34),
      p2: new Color4(0.64, 1.0, 0.88, 0.24),
    },
    castle: {
      clear: new Color4(0.05, 0.08, 0.07, 1),
      ambient: new Color3(0.12, 0.15, 0.11),
      hemi: new Color3(0.96, 0.95, 0.86),
      key: new Color3(1.0, 0.94, 0.8),
      rim: new Color3(0.56, 0.88, 0.64),
      boardFrame: new Color3(0.15, 0.15, 0.13),
      gold: new Color3(0.86, 0.72, 0.38),
      azure: new Color3(0.42, 0.86, 0.96),
      azureEmissive: new Color3(0.14, 0.56, 0.74),
      goldCrystal: new Color3(0.98, 0.84, 0.42),
      goldCrystalEmissive: new Color3(0.72, 0.52, 0.12),
      p1: new Color4(1.0, 0.9, 0.54, 0.28),
      p2: new Color4(0.56, 0.94, 0.68, 0.22),
    },
  };

  let currentArenaTheme: ArenaThemeId = 'starlight';
  let skyVisibleFlag = true;

  const applyArenaTheme = (theme: ArenaThemeId) => {
    const safeTheme: ArenaThemeId = BOARD_MAT_URLS[theme] ? theme : 'starlight';
    currentArenaTheme = safeTheme;
    themeProps.setTheme(safeTheme);
    deckMat.albedoTexture = floorTex;

    const isStarlight = safeTheme === 'starlight';
    if (!boardMatTextures[safeTheme]) {
      boardMatTextures[safeTheme] = new Texture(BOARD_MAT_URLS[safeTheme], scene, true, true);
    }
    boardArtMat.albedoTexture = boardMatTextures[safeTheme] ?? initBoardTex;

    // 100% Unified Single-Layer 3D World Architecture:
    // - Starlight uses its circular marble floating island + aurora backdrop (`world_starlight_v2.jpg`).
    // - All 11 Mythic Arenas DISABLE the separate 2D screen wallpaper completely and project ONE unified
    //   16:9 top-down 3D-rendered arena map (`56 x 31.5`) across the ENTIRE 3D ground plane!
    //   ZERO mismatched horizon, ZERO floating box, ZERO two-layer overlap — 100% cohesive 3D world!
    if (isStarlight) {
      if (arenaBgTextures.starlight) {
        arenaWorldBg.texture = arenaBgTextures.starlight;
      }
      arenaWorldBg.layerMask = skyVisibleFlag ? 0x0fffffff : 0;
      boardArtPlane.scaling.set(1, 1, 1);
      boardArtPlane.position.set(0, 0.028, 0);
      boardArtMat.opacityTexture = null;
      boardArtMat.transparencyMode = PBRMaterial.PBRMATERIAL_OPAQUE;
      boardArtMat.alpha = 1.0;
    } else {
      arenaWorldBg.layerMask = 0;
      boardArtPlane.scaling.set(5.3, 1, 3.45); // Oversized 16:9 unified 3D arena world (80m x 49m) — ZERO black edges even in High View!
      boardArtPlane.position.set(0, -0.02, 0.5);
      boardArtMat.opacityTexture = null;
      boardArtMat.transparencyMode = PBRMaterial.PBRMATERIAL_OPAQUE;
      boardArtMat.alpha = 1.0;
    }

    const p = THEME_PALETTES[safeTheme];
    scene.clearColor = p.clear;
    scene.ambientColor = p.ambient;
    hemiLight.diffuse = p.hemi;
    keyLight.diffuse = p.key;
    rimLight.diffuse = p.rim;
    deckMat.albedoColor = new Color3(1, 1, 1);
    marbleMat.albedoColor = new Color3(0.14, 0.2, 0.32);
    darkStoneMat.albedoColor = new Color3(0.09, 0.14, 0.23);
    boardFrameMat.albedoColor = p.boardFrame;
    goldMat.albedoColor = p.gold;
    azureCrystalMat.albedoColor = p.azure;
    azureCrystalMat.emissiveColor = p.azureEmissive;
    goldCrystalMat.albedoColor = p.goldCrystal;
    goldCrystalMat.emissiveColor = p.goldCrystalEmissive;
    ambientParticles.color1 = p.p1;
    ambientParticles.color2 = p.p2;
  };

  const highlightHex = (hex: HexCoord | null) => {
    if (currentHoveredKey) {
      const prev = hexMeshes.get(currentHoveredKey);
      if (prev) {
        prev.material = prev.metadata?.isPlayer ? playerHexMat : enemyHexMat;
      }
      currentHoveredKey = null;
    }
    if (hex) {
      const k = hexKey(hex.col, hex.row);
      const mesh = hexMeshes.get(k);
      if (mesh && mesh.metadata?.isPlayer) {
        mesh.material = hoverHexMat;
        currentHoveredKey = k;
      }
    }
  };

  let currentHoveredBench: number | null = null;
  const highlightBenchSlot = (slotIndex: number | null) => {
    if (currentHoveredBench !== null && benchMeshes[currentHoveredBench]) {
      benchMeshes[currentHoveredBench].material = benchMat;
    }
    currentHoveredBench = slotIndex;
    if (slotIndex !== null && benchMeshes[slotIndex]) {
      benchMeshes[slotIndex].material = benchHoverMat;
    }
  };

  const setEnemyBenchVisible = (visible: boolean) => {
    enemyBenchRoot.setEnabled(visible);
  };

  // === 5C. TACTICAL 3D ATTACK RANGE RING (Shown on prep unit selection / drag) ===
  const rangeRingRoot = new TransformNode('attackRangeRingRoot', scene);
  rangeRingRoot.parent = combatArenaRoot;
  rangeRingRoot.setEnabled(false);

  const rangeRingMat = new StandardMaterial('attackRangeRingMat', scene);
  rangeRingMat.emissiveColor = new Color3(0.24, 0.86, 1.0);
  rangeRingMat.diffuseColor = new Color3(0.18, 0.72, 0.96);
  rangeRingMat.disableLighting = true;
  rangeRingMat.alpha = 0.78;
  rangeRingMat.backFaceCulling = false;

  const rangeDiscMat = new StandardMaterial('attackRangeDiscMat', scene);
  rangeDiscMat.emissiveColor = new Color3(0.16, 0.76, 0.98);
  rangeDiscMat.disableLighting = true;
  rangeDiscMat.alpha = 0.12;
  rangeDiscMat.backFaceCulling = false;

  const rangeTorus = MeshBuilder.CreateTorus(
    'attackRangeTorus',
    { diameter: 2.0, thickness: 0.045, tessellation: 56 },
    scene,
  );
  rangeTorus.position.y = 0.12;
  rangeTorus.material = rangeRingMat;
  rangeTorus.isPickable = false;
  rangeTorus.parent = rangeRingRoot;

  const rangeDisc = MeshBuilder.CreateDisc(
    'attackRangeDisc',
    { radius: 1.0, tessellation: 48 },
    scene,
  );
  rangeDisc.rotation.x = Math.PI / 2;
  rangeDisc.position.y = 0.095;
  rangeDisc.material = rangeDiscMat;
  rangeDisc.isPickable = false;
  rangeDisc.parent = rangeRingRoot;
  glowLayer.addExcludedMesh(rangeDisc);

  let rangeRingBaseScale = 1;
  const showAttackRangeRing = (centerX: number, centerZ: number, rangeHexes: number) => {
    const clampedRange = Math.max(1, Math.min(7, rangeHexes));
    // Matches hex center-to-center spacing (HEX_RADIUS * sqrt(3) ≈ 1.905)
    const worldRadius = clampedRange * (HEX_RADIUS * Math.sqrt(3)) + 0.35;
    rangeRingBaseScale = worldRadius;
    rangeRingRoot.position.set(centerX, 0, centerZ);
    rangeRingRoot.scaling.set(worldRadius, 1, worldRadius);
    rangeRingRoot.setEnabled(true);
  };

  const hideAttackRangeRing = () => {
    rangeRingRoot.setEnabled(false);
  };

  const setInterestOrbs = (playerInterest: number, enemyInterest = 2) => {
    playerInterestOrbs.forEach((orb, idx) => {
      orb.isVisible = idx < playerInterest;
    });
    enemyInterestOrbs.forEach((orb, idx) => {
      orb.isVisible = idx < enemyInterest;
    });
  };

  const setGlowEnabled = (enabled: boolean) => {
    glowLayer.isEnabled = enabled;
  };

  const setArenaVisible = (visible: boolean) => {
    combatArenaRoot.setEnabled(visible);
  };

  const setSkyVisible = (visible: boolean) => {
    skyVisibleFlag = visible;
    arenaWorldBg.layerMask = visible && currentArenaTheme === 'starlight' ? 0x0fffffff : 0;
    if (visible) {
      ambientParticles.start();
    } else {
      ambientParticles.stop();
    }
  };

  const update = (dt: number) => {
    if (!combatArenaRoot.isEnabled()) return;
    elapsed += dt;
    archPortalDisc.rotation.z += dt * 0.35;
    arenaCompass.rotation.y -= dt * 0.08;
    for (const c of floatingSpireCrystals) {
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 1.9 + c.phase) * 0.28;
      c.mesh.rotation.y += dt * 0.65;
    }
    for (const s of satelliteIslands) {
      s.node.position.y = s.baseY + Math.sin(elapsed * 1.15 + s.phase) * 0.42;
    }
    for (const orb of playerInterestOrbs) {
      if (orb.isVisible) orb.rotation.y += dt * 1.6;
    }
    for (const orb of enemyInterestOrbs) {
      if (orb.isVisible) orb.rotation.y -= dt * 1.6;
    }
    themeProps.update(dt);
    if (rangeRingRoot.isEnabled()) {
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.018;
      rangeRingRoot.scaling.set(rangeRingBaseScale * pulse, 1, rangeRingBaseScale * pulse);
      rangeTorus.rotation.y += dt * 0.45;
    }
  };

  setHexVisibilityForPhase('prep');

  return {
    shadowGenerator,
    glowLayer,
    hexMeshes,
    setArenaVisible,
    setSkyVisible,
    setHexVisibilityForPhase,
    applyArenaTheme,
    highlightHex,
    highlightBenchSlot,
    showAttackRangeRing,
    hideAttackRangeRing,
    setEnemyBenchVisible,
    setInterestOrbs,
    setGlowEnabled,
    update,
  };
}
