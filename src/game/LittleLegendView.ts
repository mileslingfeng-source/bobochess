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
import {
  LITTLE_LEGEND_MAP,
  LITTLE_LEGEND_RARITY_META,
  type LittleLegendSpeciesId,
} from '../shared/data/littleLegends';

/**
 * 8 Bespoke 3D Mythical Beast Little Legends (《山海经》 & Celestial Mythology):
 * - jiuweihu (青丘九尾狐): 9 fanned glowing tails, fox snout & ears, crescent smiling eyes, rosy cheeks, spirit orb
 * - qinglong (沧溟小青龙): Antlers, dragon whiskers, serpentine crest, orbiting golden dragon pearl, proud slanted eyes
 * - baihu (监兵小白虎): Striped cub body, forehead 王-stripes, cheek tufts, cute fangs, prowling paws & swishing tail
 * - zhuque (丹穴小朱雀): Wide fluttering flame wings, 3 blazing head plumes, golden beak, trailing phoenix tail feathers
 * - qilin (瑞兆玉麒麟): Single curved golden horn, golden mane collar, floating auspicious cloud cushions under hooves
 * - taotie (饕餮小凶兽): Chubby purple-bronze glutton beast, curved bull horns, wide open hungry grin with cute white teeth
 * - kunpeng (逍遥小鲲鹏): Starry cosmic baby whale-roc, wide translucent wing-fins, sweeping tail fluke, starry eyes
 * - baize (聆音白泽兽): Fluffy cloud-mane lion-hound, twin jade antlers, glowing third wisdom eye on forehead, golden bell
 */
export class LittleLegendView {
  public readonly root: TransformNode;
  private scene: Scene;
  private shadowGenerator: ShadowGenerator;
  private name: string;
  private speciesId: LittleLegendSpeciesId;
  private starLevel: 1 | 2 | 3 = 1;
  private starHaloNode: TransformNode | null = null;

  private bodyGroup: TransformNode;
  private modelContainer: TransformNode;
  private groundRing: Mesh;
  private ringMat: StandardMaterial;
  private moveMarker: Mesh;
  private moveMarkerMat: StandardMaterial;
  private streakAuraGroup: TransformNode;
  private streakEmbers: Array<{ mesh: Mesh; angle: number; radius: number; speed: number; phase: number; isCore: boolean }> = [];
  private streakOuterMat!: StandardMaterial;
  private streakCoreMat!: StandardMaterial;
  private streakEmberMat!: StandardMaterial;
  private streakTier: 0 | 1 | 2 | 3 = 0; // 0=none, 1=小火(3-4), 2=大火(5), 3=极焰(>5)
  private dizzyStarsGroup: TransformNode;
  private streakLevel = 0;
  private bodyMeshes: Mesh[] = [];
  private bodyMatOriginals = new Map<PBRMaterial | StandardMaterial, Color3>();

  // Animated sub-parts specific to each beast's unique pose & expression!
  private headNode: TransformNode | null = null;
  private wingLeft: TransformNode | null = null;
  private wingRight: TransformNode | null = null;
  private tailGroup: TransformNode | null = null;
  private orbitProp: TransformNode | null = null;
  private jawNode: TransformNode | null = null;

  private targetPos: Vector3 | null = null;
  private speed = 8.4;
  private bobPhase = 0;
  private emoteTimer = 0;
  private hurtTimer = 0;
  private hurtDuration = 0.72;
  private hurtIntensity = 1;
  private knockedOut = false;
  private hurtFlashApplied = false;
  private absorbPulseTimer = 0;
  private markerTimer = 0;
  private isMoving = false;

  constructor(
    scene: Scene,
    shadowGenerator: ShadowGenerator,
    name: string,
    speciesId: LittleLegendSpeciesId = 'yuntuan',
    startPos = new Vector3(-8.55, 0.08, -7.15),
    starLevel: 1 | 2 | 3 = 1,
  ) {
    this.scene = scene;
    this.shadowGenerator = shadowGenerator;
    this.name = name;
    this.speciesId = LITTLE_LEGEND_MAP[speciesId] ? speciesId : 'yuntuan';
    this.starLevel = starLevel;

    this.root = new TransformNode(`littleLegend_${name}`, scene);
    this.root.position.copyFrom(startPos);

    this.bodyGroup = new TransformNode(`llBody_${name}`, scene);
    this.bodyGroup.parent = this.root;

    this.modelContainer = new TransformNode(`llSpecies_${name}`, scene);
    this.modelContainer.parent = this.bodyGroup;

    const spec = LITTLE_LEGEND_MAP[speciesId];
    const ringTex = createRuneRingTexture(scene, spec.glowHex);
    this.ringMat = new StandardMaterial(`llRingMat_${name}`, scene);
    this.ringMat.diffuseTexture = ringTex;
    this.ringMat.emissiveTexture = ringTex;
    this.ringMat.opacityTexture = ringTex;
    this.ringMat.emissiveColor = Color3.FromHexString(spec.glowHex);
    this.ringMat.disableLighting = true;
    this.ringMat.backFaceCulling = false;

    this.groundRing = MeshBuilder.CreateGround(`llRing_${name}`, { width: 1.5, height: 1.5 }, scene);
    this.groundRing.position.y = 0.06;
    this.groundRing.material = this.ringMat;
    this.groundRing.parent = this.root;
    this.groundRing.isPickable = false;

    this.moveMarkerMat = new StandardMaterial(`llMoveMarkerMat_${name}`, scene);
    this.moveMarkerMat.diffuseTexture = ringTex;
    this.moveMarkerMat.emissiveTexture = ringTex;
    this.moveMarkerMat.opacityTexture = ringTex;
    this.moveMarkerMat.emissiveColor = new Color3(0.45, 0.96, 1.0);
    this.moveMarkerMat.disableLighting = true;
    this.moveMarkerMat.backFaceCulling = false;

    this.moveMarker = MeshBuilder.CreateGround(`llMoveMarker_${name}`, { width: 1.15, height: 1.15 }, scene);
    this.moveMarker.material = this.moveMarkerMat;
    this.moveMarker.isVisible = false;
    this.moveMarker.isPickable = false;

    // Authentic TFT Win-Streak Effect (activates at streak >= 3):
    // Clean, larger Tactician scale + warm upward-rising fire wisps & sparks (NO spinning rings or spikes!).
    this.streakAuraGroup = new TransformNode(`llStreakAura_${name}`, scene);
    this.streakAuraGroup.parent = this.root;
    this.streakAuraGroup.position.y = 0.08;
    this.streakOuterMat = this.glow('streakFlameOuter', '#ff7a18', 0.88);
    this.streakCoreMat = this.glow('streakFlameCore', '#ffe26a', 0.94);
    this.streakEmberMat = this.glow('streakFlameEmber', '#ffaa2e', 0.92);

    // 18 rising fire wisps & sparks billowing smoothly upward around the Tactician
    for (let i = 0; i < 18; i++) {
      const isCore = i < 8;
      const wisp = isCore
        ? MeshBuilder.CreateSphere(`llStreakWisp_${name}_${i}`, { diameterX: 0.22, diameterY: 0.36, diameterZ: 0.22, segments: 6 }, scene)
        : MeshBuilder.CreatePolyhedron(`llStreakEmber_${name}_${i}`, { type: 1, size: 0.095 }, scene);
      wisp.parent = this.streakAuraGroup;
      wisp.material = isCore ? (i % 2 === 0 ? this.streakOuterMat : this.streakCoreMat) : this.streakEmberMat;
      wisp.isPickable = false;
      this.streakEmbers.push({
        mesh: wisp,
        angle: (i / 18) * Math.PI * 2 + (i % 3) * 0.21,
        radius: isCore ? 0.42 + (i % 3) * 0.16 : 0.56 + (i % 4) * 0.16,
        speed: isCore ? 0.95 + (i % 4) * 0.18 : 1.2 + (i % 5) * 0.22,
        phase: (i * 0.37) % 1.0,
        isCore,
      });
    }
    this.streakAuraGroup.setEnabled(false);

    // 3D Dizzy Impact Stars Halo (activates when Little Legend takes Tactician HP damage!)
    this.dizzyStarsGroup = new TransformNode(`llDizzyStars_${name}`, scene);
    this.dizzyStarsGroup.parent = this.bodyGroup;
    this.dizzyStarsGroup.position.set(0, 1.95, 0);
    const dizzyStarMat = this.glow('dizzyStar', '#ffe658', 0.96);
    const dizzyRingMat = this.glow('dizzyRing', '#ff5468', 0.82);
    const dRing = MeshBuilder.CreateTorus(
      `llDizzyRing_${name}`,
      { diameter: 1.05, thickness: 0.045, tessellation: 18 },
      scene,
    );
    dRing.parent = this.dizzyStarsGroup;
    dRing.material = dizzyRingMat;
    dRing.isPickable = false;
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const star = MeshBuilder.CreatePolyhedron(
        `llDizzyStar_${name}_${i}`,
        { type: 1, size: 0.13 },
        scene,
      );
      star.parent = this.dizzyStarsGroup;
      star.position.set(Math.cos(ang) * 0.56, 0.06, Math.sin(ang) * 0.56);
      star.material = dizzyStarMat;
      star.isPickable = false;
    }
    this.dizzyStarsGroup.setEnabled(false);

    this.buildSpeciesGeometry(speciesId);
  }

  public setStreakLevel(streak: number): void {
    this.streakLevel = Math.max(0, streak);
    const tier: 0 | 1 | 2 | 3 =
      this.streakLevel > 5 ? 3 : this.streakLevel === 5 ? 2 : this.streakLevel >= 3 ? 1 : 0;
    this.streakTier = tier;
    this.streakAuraGroup.setEnabled(tier > 0);
    if (tier === 0) return;

    if (tier === 1) {
      // 小火 (3..4 wins): Warm golden-amber rising fire
      const cOuter = Color3.FromHexString('#ff8c1a');
      const cCore = Color3.FromHexString('#ffe670');
      const cEmber = Color3.FromHexString('#ffb638');
      this.streakOuterMat.emissiveColor = cOuter;
      this.streakOuterMat.diffuseColor = cOuter;
      this.streakCoreMat.emissiveColor = cCore;
      this.streakCoreMat.diffuseColor = cCore;
      this.streakEmberMat.emissiveColor = cEmber;
      this.streakAuraGroup.scaling.set(1.0, 1.0, 1.0);
    } else if (tier === 2) {
      // 大火 (5 wins): Blazing orange-crimson rising flames
      const cOuter = Color3.FromHexString('#ff4614');
      const cCore = Color3.FromHexString('#ffd84a');
      const cEmber = Color3.FromHexString('#ff8624');
      this.streakOuterMat.emissiveColor = cOuter;
      this.streakOuterMat.diffuseColor = cOuter;
      this.streakCoreMat.emissiveColor = cCore;
      this.streakCoreMat.diffuseColor = cCore;
      this.streakEmberMat.emissiveColor = cEmber;
      this.streakAuraGroup.scaling.set(1.12, 1.18, 1.12);
    } else {
      // 极焰 (6+ wins): Intense golden-white hot rising fire embers
      const cOuter = Color3.FromHexString('#ff3312');
      const cCore = Color3.FromHexString('#fff49c');
      const cEmber = Color3.FromHexString('#ffb830');
      this.streakOuterMat.emissiveColor = cOuter;
      this.streakOuterMat.diffuseColor = cOuter;
      this.streakCoreMat.emissiveColor = cCore;
      this.streakCoreMat.diffuseColor = cCore;
      this.streakEmberMat.emissiveColor = cEmber;
      this.streakAuraGroup.scaling.set(1.24, 1.35, 1.24);
    }
  }

  public getSpeciesId(): LittleLegendSpeciesId {
    return this.speciesId;
  }

  public getStarLevel(): 1 | 2 | 3 {
    return this.starLevel;
  }

  public setSpecies(speciesId: LittleLegendSpeciesId, playEmote = true, starLevel?: 1 | 2 | 3): void {
    const resolved: LittleLegendSpeciesId = LITTLE_LEGEND_MAP[speciesId] ? speciesId : 'yuntuan';
    const nextStar = starLevel ?? this.starLevel;
    if (this.speciesId === resolved && this.starLevel === nextStar) return;
    this.speciesId = resolved;
    this.starLevel = nextStar;
    this.buildSpeciesGeometry(resolved);
    if (playEmote) {
      this.triggerEmote();
    }
  }

  public setStarLevel(starLevel: 1 | 2 | 3): void {
    if (this.starLevel === starLevel) return;
    this.starLevel = starLevel;
    this.buildSpeciesGeometry(this.speciesId);
  }

  public isVisible(): boolean {
    return this.root.isEnabled();
  }

  private pbr(tag: string, hex: string, metallic = 0.12, roughness = 0.36, glowHex?: string): PBRMaterial {
    const m = new PBRMaterial(`ll_${this.name}_${tag}_${Math.random().toString(36).slice(2, 6)}`, this.scene);
    m.albedoColor = Color3.FromHexString(hex);
    m.metallic = metallic;
    m.roughness = roughness;
    if (glowHex) m.emissiveColor = Color3.FromHexString(glowHex).scale(0.32);
    return m;
  }

  private glow(tag: string, hex: string, alpha = 1): StandardMaterial {
    const m = new StandardMaterial(`llg_${this.name}_${tag}_${Math.random().toString(36).slice(2, 6)}`, this.scene);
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

  private addMesh(mesh: Mesh, parent: TransformNode, mat: PBRMaterial | StandardMaterial, castShadow = false): Mesh {
    mesh.parent = parent;
    mesh.material = mat;
    mesh.isPickable = false;
    this.bodyMeshes.push(mesh);
    if (!this.bodyMatOriginals.has(mat)) {
      this.bodyMatOriginals.set(mat, (mat.emissiveColor ?? Color3.Black()).clone());
    }
    if (castShadow) this.shadowGenerator.addShadowCaster(mesh);
    return mesh;
  }

  private buildSpeciesGeometry(speciesId: LittleLegendSpeciesId): void {
    // Clean old species meshes
    this.modelContainer.dispose(false, true);
    this.bodyMeshes = [];
    this.bodyMatOriginals.clear();
    this.hurtFlashApplied = false;
    this.modelContainer = new TransformNode(`llSpecies_${this.name}_${speciesId}`, this.scene);
    this.modelContainer.parent = this.bodyGroup;
    this.headNode = null;
    this.wingLeft = null;
    this.wingRight = null;
    this.tailGroup = null;
    this.orbitProp = null;
    this.jawNode = null;

    const spec = LITTLE_LEGEND_MAP[speciesId] ?? LITTLE_LEGEND_MAP.yuntuan;
    this.starHaloNode = null;
    const ringTex = createRuneRingTexture(this.scene, spec.glowHex);
    this.ringMat.diffuseTexture = ringTex;
    this.ringMat.emissiveTexture = ringTex;
    this.ringMat.opacityTexture = ringTex;
    this.ringMat.emissiveColor = Color3.FromHexString(spec.glowHex);

    const pri = this.pbr('pri', spec.primaryHex, 0.08, 0.38, spec.primaryHex);
    const sec = this.pbr('sec', spec.secondaryHex, 0.12, 0.4);
    const acc = this.pbr('acc', spec.accentHex, 0.72, 0.24, spec.accentHex);
    const glw = this.glow('glw', spec.glowHex);
    const softGlw = this.glow('sglw', spec.glowHex, 0.72);
    const darkEye = this.pbr('eye', '#101522', 0.2, 0.1);
    const whiteShine = this.glow('shine', '#ffffff');
    const blushMat = this.glow('blush', '#ff7ba8', 0.78);

    const root = this.modelContainer;

    const addCuteEyes = (
      head: TransformNode,
      y: number,
      z: number,
      xSep: number,
      style: 'happy' | 'fierce' | 'starry' | 'serene' | 'cheeky',
      irisHex?: string,
    ) => {
      const irisMat = irisHex ? this.glow('iris', irisHex) : darkEye;
      for (const s of [-1, 1]) {
        if (style === 'happy') {
          // Smiling crescent eye + rosy blush cheek!
          const arc = this.addMesh(
            MeshBuilder.CreateTorus(`eyeH_${s}`, { diameter: 0.18, thickness: 0.045, tessellation: 12 }, this.scene),
            head,
            darkEye,
          );
          arc.position.set(s * xSep, y, z);
          arc.scaling.set(1.1, 0.55, 0.4);
          arc.rotation.z = s * -0.18;
          const blush = this.addMesh(MeshBuilder.CreateSphere(`bl_${s}`, { diameterX: 0.16, diameterY: 0.08, diameterZ: 0.05 }, this.scene), head, blushMat);
          blush.position.set(s * (xSep + 0.1), y - 0.1, z - 0.02);
        } else {
          const eye = this.addMesh(MeshBuilder.CreateSphere(`eye_${s}`, { diameter: style === 'starry' ? 0.2 : 0.16, segments: 10 }, this.scene), head, irisMat);
          eye.position.set(s * xSep, y, z);
          const glint = this.addMesh(MeshBuilder.CreateSphere(`gl_${s}`, { diameter: 0.065, segments: 6 }, this.scene), head, whiteShine);
          glint.position.set(s * xSep + 0.035, y + 0.045, z + 0.075);
          if (style === 'fierce') {
            const brow = this.addMesh(MeshBuilder.CreateBox(`br_${s}`, { width: 0.22, height: 0.055, depth: 0.06 }, this.scene), head, sec);
            brow.position.set(s * xSep, y + 0.12, z + 0.02);
            brow.rotation.z = -s * 0.32;
          } else if (style === 'starry' || style === 'cheeky') {
            const blush = this.addMesh(MeshBuilder.CreateSphere(`bl_${s}`, { diameterX: 0.15, diameterY: 0.08, diameterZ: 0.05 }, this.scene), head, blushMat);
            blush.position.set(s * (xSep + 0.1), y - 0.1, z - 0.03);
          }
        }
      }
    };

    switch (spec.archetype) {
      // 1. 青丘九尾狐 (Nine-Tailed Spirit Fox)
      case 'jiuweihu': {
        const torso = this.addMesh(MeshBuilder.CreateSphere('foxTorso', { diameterX: 0.9, diameterY: 0.86, diameterZ: 1.05, segments: 14 }, this.scene), root, pri, true);
        torso.position.set(0, 0.56, 0);
        const chestFur = this.addMesh(MeshBuilder.CreateSphere('foxChest', { diameterX: 0.68, diameterY: 0.62, diameterZ: 0.42 }, this.scene), root, sec);
        chestFur.position.set(0, 0.54, 0.42);
        for (const s of [-1, 1]) {
          const paw = this.addMesh(MeshBuilder.CreateSphere(`fp_${s}`, { diameter: 0.26 }, this.scene), root, sec, true);
          paw.position.set(s * 0.28, 0.16, 0.36);
        }
        const head = new TransformNode('foxHeadNode', this.scene);
        head.parent = root;
        head.position.set(0, 1.18, 0.16);
        this.headNode = head;
        this.addMesh(MeshBuilder.CreateSphere('foxHead', { diameterX: 0.92, diameterY: 0.82, diameterZ: 0.88, segments: 14 }, this.scene), head, pri, true);
        const snout = this.addMesh(MeshBuilder.CreateCylinder('foxSnout', { diameterTop: 0.08, diameterBottom: 0.34, height: 0.32, tessellation: 8 }, this.scene), head, pri);
        snout.rotation.x = Math.PI * 0.5;
        snout.position.set(0, -0.06, 0.44);
        const nose = this.addMesh(MeshBuilder.CreateSphere('foxNose', { diameter: 0.1 }, this.scene), head, darkEye);
        nose.position.set(0, -0.03, 0.6);
        addCuteEyes(head, 0.08, 0.38, 0.22, 'happy');
        for (const s of [-1, 1]) {
          const ear = this.addMesh(MeshBuilder.CreateCylinder(`fe_${s}`, { diameterTop: 0.02, diameterBottom: 0.3, height: 0.58, tessellation: 5 }, this.scene), head, pri, true);
          ear.position.set(s * 0.32, 0.46, 0.0);
          ear.rotation.z = -s * 0.28;
          const inner = this.addMesh(MeshBuilder.CreateCylinder(`fei_${s}`, { diameterTop: 0.01, diameterBottom: 0.18, height: 0.42, tessellation: 4 }, this.scene), head, sec);
          inner.position.set(s * 0.32, 0.44, 0.08);
          inner.rotation.z = -s * 0.28;
        }
        // 9 Fanned Luminous Fox Tails!
        const tails = new TransformNode('foxTails', this.scene);
        tails.parent = root;
        tails.position.set(0, 0.55, -0.46);
        this.tailGroup = tails;
        for (let i = 0; i < 9; i++) {
          const frac = (i / 8) * 2 - 1;
          const t = this.addMesh(MeshBuilder.CreateSphere(`ft_${i}`, { diameterX: 0.26, diameterY: 1.08, diameterZ: 0.26, segments: 8 }, this.scene), tails, i % 2 === 0 ? pri : sec, true);
          t.position.set(frac * 0.72, 0.36 + (1 - Math.abs(frac)) * 0.24, -0.22 - Math.abs(frac) * 0.12);
          t.rotation.z = -frac * 0.85;
          t.rotation.x = -0.35;
          const tip = this.addMesh(MeshBuilder.CreateSphere(`ftt_${i}`, { diameter: 0.19 }, this.scene), tails, glw);
          tip.position.set(frac * 1.05, 0.72 + (1 - Math.abs(frac)) * 0.32, -0.36);
        }
        // Orbiting sakura jade spirit orb
        this.orbitProp = new TransformNode('foxOrbOrbit', this.scene);
        this.orbitProp.parent = root;
        this.orbitProp.position.y = 1.25;
        const orb = this.addMesh(MeshBuilder.CreateSphere('foxOrb', { diameter: 0.26 }, this.scene), this.orbitProp, glw);
        orb.position.set(0.85, 0.15, 0.1);
        break;
      }

      // 2. 沧溟小青龙 (Azure Celestial Dragon)
      case 'qinglong': {
        const torso = this.addMesh(MeshBuilder.CreateSphere('drgTorso', { diameterX: 0.88, diameterY: 1.12, diameterZ: 0.92, segments: 14 }, this.scene), root, pri, true);
        torso.position.set(0, 0.72, 0);
        const belly = this.addMesh(MeshBuilder.CreateSphere('drgBelly', { diameterX: 0.56, diameterY: 0.82, diameterZ: 0.32 }, this.scene), root, acc);
        belly.position.set(0, 0.66, 0.36);
        const head = new TransformNode('drgHeadNode', this.scene);
        head.parent = root;
        head.position.set(0, 1.42, 0.16);
        this.headNode = head;
        this.addMesh(MeshBuilder.CreateSphere('drgHead', { diameterX: 0.88, diameterY: 0.76, diameterZ: 0.96, segments: 14 }, this.scene), head, pri, true);
        const snout = this.addMesh(MeshBuilder.CreateBox('drgSnout', { width: 0.44, height: 0.26, depth: 0.46 }, this.scene), head, pri);
        snout.position.set(0, -0.06, 0.44);
        addCuteEyes(head, 0.1, 0.38, 0.24, 'fierce', '#ffe45c');
        // Branching Golden Antlers & Flowing Dragon Whiskers!
        for (const s of [-1, 1]) {
          const ant = this.addMesh(MeshBuilder.CreateCylinder(`dant_${s}`, { diameterTop: 0.04, diameterBottom: 0.13, height: 0.72, tessellation: 6 }, this.scene), head, acc, true);
          ant.position.set(s * 0.28, 0.52, -0.06);
          ant.rotation.z = -s * 0.36;
          ant.rotation.x = -0.25;
          const branch = this.addMesh(MeshBuilder.CreateCylinder(`dbr_${s}`, { diameterTop: 0.03, diameterBottom: 0.08, height: 0.34, tessellation: 6 }, this.scene), head, acc);
          branch.position.set(s * 0.42, 0.62, 0.02);
          branch.rotation.z = -s * 0.85;
          const whisk = this.addMesh(MeshBuilder.CreateCylinder(`dw_${s}`, { diameter: 0.04, height: 0.65, tessellation: 6 }, this.scene), head, glw);
          whisk.position.set(s * 0.36, -0.08, 0.52);
          whisk.rotation.z = s * 1.1;
          whisk.rotation.x = 0.25;
        }
        // Coiled Dragon Tail + Spine Crest
        const tail = new TransformNode('drgTail', this.scene);
        tail.parent = root;
        tail.position.set(0, 0.42, -0.45);
        this.tailGroup = tail;
        for (let i = 0; i < 5; i++) {
          const seg = this.addMesh(MeshBuilder.CreateSphere(`dts_${i}`, { diameter: 0.44 - i * 0.06 }, this.scene), tail, pri, true);
          seg.position.set(Math.sin(i * 0.6) * 0.26, i * 0.12, -i * 0.26);
          const fin = this.addMesh(MeshBuilder.CreateCylinder(`dtf_${i}`, { diameterTop: 0.02, diameterBottom: 0.12, height: 0.26, tessellation: 4 }, this.scene), tail, acc);
          fin.position.set(Math.sin(i * 0.6) * 0.26, i * 0.12 + 0.22, -i * 0.26);
        }
        // Orbiting Dragon Pearl of Wisdom!
        this.orbitProp = new TransformNode('drgPearlOrbit', this.scene);
        this.orbitProp.parent = root;
        this.orbitProp.position.y = 1.45;
        const pearl = this.addMesh(MeshBuilder.CreateSphere('drgPearl', { diameter: 0.32 }, this.scene), this.orbitProp, glw);
        pearl.position.set(0.92, 0.1, 0);
        break;
      }

      // 3. 监兵小白虎 (White Tiger Guardian Cub)
      case 'baihu': {
        const torso = this.addMesh(MeshBuilder.CreateSphere('tigTorso', { diameterX: 1.08, diameterY: 0.94, diameterZ: 1.15, segments: 14 }, this.scene), root, pri, true);
        torso.position.set(0, 0.56, 0);
        // Dark tiger stripes on back
        for (let i = 0; i < 3; i++) {
          const st = this.addMesh(MeshBuilder.CreateBox(`tst_${i}`, { width: 0.88, height: 0.12, depth: 0.14 }, this.scene), root, sec);
          st.position.set(0, 0.88 - i * 0.1, -0.25 + i * 0.24);
        }
        // 4 sturdy cub paws
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const paw = this.addMesh(MeshBuilder.CreateSphere(`tpaw_${sx}_${sz}`, { diameter: 0.32 }, this.scene), root, pri, true);
            paw.position.set(sx * 0.36, 0.18, sz * 0.34);
          }
        }
        const head = new TransformNode('tigHeadNode', this.scene);
        head.parent = root;
        head.position.set(0, 1.16, 0.22);
        this.headNode = head;
        this.addMesh(MeshBuilder.CreateSphere('tigHead', { diameterX: 1.04, diameterY: 0.88, diameterZ: 0.94, segments: 14 }, this.scene), head, pri, true);
        // Iconic Chinese "王" Tiger Forehead Mark!
        const wVert = this.addMesh(MeshBuilder.CreateBox('tigWv', { width: 0.06, height: 0.24, depth: 0.06 }, this.scene), head, sec);
        wVert.position.set(0, 0.28, 0.44);
        for (let k = -1; k <= 1; k++) {
          const wBar = this.addMesh(MeshBuilder.CreateBox(`tigWh_${k}`, { width: 0.22, height: 0.045, depth: 0.06 }, this.scene), head, sec);
          wBar.position.set(0, 0.28 + k * 0.085, 0.44);
        }
        addCuteEyes(head, 0.06, 0.42, 0.24, 'fierce', '#ffb838');
        // Tiny cute tiger fangs + pink nose
        const nose = this.addMesh(MeshBuilder.CreateSphere('tigNose', { diameter: 0.12 }, this.scene), head, blushMat);
        nose.position.set(0, -0.06, 0.48);
        for (const s of [-1, 1]) {
          const ear = this.addMesh(MeshBuilder.CreateSphere(`tear_${s}`, { diameter: 0.3 }, this.scene), head, pri, true);
          ear.position.set(s * 0.38, 0.36, 0.0);
          const cheek = this.addMesh(MeshBuilder.CreateCylinder(`tchk_${s}`, { diameterTop: 0.02, diameterBottom: 0.22, height: 0.34, tessellation: 4 }, this.scene), head, pri);
          cheek.position.set(s * 0.54, -0.04, 0.1);
          cheek.rotation.z = -s * 1.4;
          const fang = this.addMesh(MeshBuilder.CreateCylinder(`tfang_${s}`, { diameterTop: 0.07, diameterBottom: 0.01, height: 0.14, tessellation: 4 }, this.scene), head, whiteShine);
          fang.position.set(s * 0.1, -0.2, 0.44);
        }
        const tail = new TransformNode('tigTail', this.scene);
        tail.parent = root;
        tail.position.set(0, 0.52, -0.52);
        this.tailGroup = tail;
        const tailMesh = this.addMesh(MeshBuilder.CreateCylinder('tigTailM', { diameterTop: 0.12, diameterBottom: 0.18, height: 0.92, tessellation: 8 }, this.scene), tail, pri, true);
        tailMesh.position.set(0, 0.26, -0.28);
        tailMesh.rotation.x = -0.85;
        const tailTip = this.addMesh(MeshBuilder.CreateSphere('tigTip', { diameter: 0.2 }, this.scene), tail, sec);
        tailTip.position.set(0, 0.55, -0.62);
        break;
      }

      // 4. 丹穴小朱雀 (Vermilion Phoenix)
      case 'zhuque': {
        const torso = this.addMesh(MeshBuilder.CreateSphere('phxTorso', { diameterX: 0.88, diameterY: 0.96, diameterZ: 0.98, segments: 14 }, this.scene), root, pri, true);
        torso.position.set(0, 0.85, 0);
        const head = new TransformNode('phxHeadNode', this.scene);
        head.parent = root;
        head.position.set(0, 1.48, 0.12);
        this.headNode = head;
        this.addMesh(MeshBuilder.CreateSphere('phxHead', { diameter: 0.78, segments: 14 }, this.scene), head, pri, true);
        // Golden phoenix beak
        const beak = this.addMesh(MeshBuilder.CreateCylinder('phxBeak', { diameterTop: 0.02, diameterBottom: 0.22, height: 0.34, tessellation: 4 }, this.scene), head, acc);
        beak.rotation.x = Math.PI * 0.5 + 0.2;
        beak.position.set(0, -0.02, 0.46);
        addCuteEyes(head, 0.08, 0.32, 0.22, 'fierce', '#fff078');
        // 3 Sweeping Blazing Crown Plumes!
        for (let i = -1; i <= 1; i++) {
          const cr = this.addMesh(MeshBuilder.CreateCylinder(`pcr_${i}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.65 - Math.abs(i) * 0.14, tessellation: 5 }, this.scene), head, glw);
          cr.position.set(i * 0.16, 0.54, -0.14);
          cr.rotation.x = -0.5;
          cr.rotation.z = -i * 0.28;
        }
        // Wide Fluttering Vermilion Flame Wings!
        for (const s of [-1, 1]) {
          const wNode = new TransformNode(`phxWing_${s}`, this.scene);
          wNode.parent = root;
          wNode.position.set(s * 0.44, 0.96, -0.06);
          if (s === -1) this.wingLeft = wNode;
          else this.wingRight = wNode;
          for (let f = 0; f < 3; f++) {
            const feather = this.addMesh(
              MeshBuilder.CreateBox(`pf_${s}_${f}`, { width: 0.92 - f * 0.16, height: 0.22, depth: 0.06 }, this.scene),
              wNode,
              f === 0 ? pri : f === 1 ? sec : glw,
              true,
            );
            feather.position.set(s * (0.45 - f * 0.08), 0.12 - f * 0.18, -f * 0.06);
            feather.rotation.z = s * (0.28 - f * 0.24);
          }
        }
        // Long Flowing Fiery Tail Plumes!
        const tail = new TransformNode('phxTail', this.scene);
        tail.parent = root;
        tail.position.set(0, 0.68, -0.45);
        this.tailGroup = tail;
        for (let i = -1; i <= 1; i++) {
          const tp = this.addMesh(MeshBuilder.CreateBox(`ptp_${i}`, { width: 0.18, height: 1.15, depth: 0.05 }, this.scene), tail, i === 0 ? glw : sec);
          tp.position.set(i * 0.24, -0.08, -0.42);
          tp.rotation.x = 1.05;
          tp.rotation.z = -i * 0.25;
        }
        break;
      }

      // 5. 瑞兆玉麒麟 (Jade Auspicious Qilin)
      case 'qilin': {
        const torso = this.addMesh(MeshBuilder.CreateSphere('qlTorso', { diameterX: 0.95, diameterY: 0.88, diameterZ: 1.18, segments: 14 }, this.scene), root, pri, true);
        torso.position.set(0, 0.66, 0);
        // Fluffy Golden Mane Collar
        const mane = this.addMesh(MeshBuilder.CreateTorus('qlMane', { diameter: 0.94, thickness: 0.24, tessellation: 14 }, this.scene), root, acc, true);
        mane.position.set(0, 0.95, 0.28);
        mane.rotation.x = 0.65;
        // 4 Auspicious Glowing Cloud Cushions under hooves!
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const cloud = this.addMesh(MeshBuilder.CreateSphere(`qlc_${sx}_${sz}`, { diameterX: 0.36, diameterY: 0.18, diameterZ: 0.36 }, this.scene), root, softGlw);
            cloud.position.set(sx * 0.35, 0.16, sz * 0.38);
          }
        }
        const head = new TransformNode('qlHeadNode', this.scene);
        head.parent = root;
        head.position.set(0, 1.28, 0.32);
        this.headNode = head;
        this.addMesh(MeshBuilder.CreateSphere('qlHead', { diameterX: 0.86, diameterY: 0.82, diameterZ: 0.96, segments: 14 }, this.scene), head, pri, true);
        addCuteEyes(head, 0.08, 0.4, 0.22, 'happy');
        // Iconic Single Radiant Curved Golden Qilin Horn!
        const horn = this.addMesh(MeshBuilder.CreateCylinder('qlHorn', { diameterTop: 0.02, diameterBottom: 0.2, height: 0.72, tessellation: 8 }, this.scene), head, acc, true);
        horn.position.set(0, 0.56, 0.2);
        horn.rotation.x = 0.38;
        const tail = new TransformNode('qlTail', this.scene);
        tail.parent = root;
        tail.position.set(0, 0.68, -0.58);
        this.tailGroup = tail;
        const tuft = this.addMesh(MeshBuilder.CreateSphere('qlTuft', { diameter: 0.44 }, this.scene), tail, acc);
        tuft.position.set(0, 0.25, -0.22);
        break;
      }

      // 6. 饕餮小凶兽 (Chibi Mythical Taotie Beast)
      case 'taotie': {
        // Extra round chubby glutton body!
        const torso = this.addMesh(MeshBuilder.CreateSphere('ttTorso', { diameterX: 1.26, diameterY: 1.18, diameterZ: 1.16, segments: 14 }, this.scene), root, pri, true);
        torso.position.set(0, 0.72, 0);
        // Bronze ancient rune collar
        const collar = this.addMesh(MeshBuilder.CreateTorus('ttCollar', { diameter: 1.08, thickness: 0.14, tessellation: 16 }, this.scene), root, acc);
        collar.position.set(0, 0.36, 0);
        const head = new TransformNode('ttHeadNode', this.scene);
        head.parent = root;
        head.position.set(0, 0.94, 0.18);
        this.headNode = head;
        addCuteEyes(head, 0.26, 0.48, 0.28, 'cheeky', '#e882ff');
        // Giant Wide Open Hungry Grin + Cute White Teeth (Animated Chomp!)
        const jaw = new TransformNode('ttJaw', this.scene);
        jaw.parent = head;
        jaw.position.set(0, -0.1, 0.48);
        this.jawNode = jaw;
        this.addMesh(MeshBuilder.CreateBox('ttMouth', { width: 0.68, height: 0.26, depth: 0.22 }, this.scene), jaw, sec);
        for (let i = -2; i <= 2; i++) {
          const tooth = this.addMesh(MeshBuilder.CreateCylinder(`ttt_${i}`, { diameterTop: 0.08, diameterBottom: 0.02, height: 0.12, tessellation: 4 }, this.scene), jaw, whiteShine);
          tooth.position.set(i * 0.13, 0.09, 0.1);
        }
        // Wide Curved Bronze Ram-Bull Horns!
        for (const s of [-1, 1]) {
          const horn = this.addMesh(MeshBuilder.CreateTorus(`tth_${s}`, { diameter: 0.62, thickness: 0.15, tessellation: 14 }, this.scene), head, acc, true);
          horn.position.set(s * 0.56, 0.44, -0.02);
          horn.rotation.y = s * 0.5;
        }
        break;
      }

      // 7. 逍遥小鲲鹏 (Starry Celestial Kunpeng Whale-Roc)
      case 'kunpeng': {
        // Sleek floating cosmic whale-bird body!
        const body = this.addMesh(MeshBuilder.CreateSphere('kpBody', { diameterX: 1.05, diameterY: 0.86, diameterZ: 1.56, segments: 16 }, this.scene), root, pri, true);
        body.position.set(0, 0.95, 0);
        const belly = this.addMesh(MeshBuilder.CreateSphere('kpBelly', { diameterX: 0.86, diameterY: 0.44, diameterZ: 1.24 }, this.scene), root, sec);
        belly.position.set(0, 0.72, 0.06);
        const head = new TransformNode('kpHead', this.scene);
        head.parent = root;
        head.position.set(0, 0.98, 0.42);
        this.headNode = head;
        addCuteEyes(head, 0.06, 0.28, 0.34, 'starry', '#fff296');
        // Glowing Constellation Spots on Back!
        for (let i = 0; i < 4; i++) {
          const star = this.addMesh(MeshBuilder.CreateSphere(`kps_${i}`, { diameter: 0.12 }, this.scene), root, acc);
          star.position.set((i % 2 === 0 ? -1 : 1) * 0.22, 1.35, 0.25 - i * 0.24);
        }
        // Wide Translucent Starlight Pectoral Wing-Fins!
        for (const s of [-1, 1]) {
          const finNode = new TransformNode(`kpFin_${s}`, this.scene);
          finNode.parent = root;
          finNode.position.set(s * 0.48, 0.92, 0.05);
          if (s === -1) this.wingLeft = finNode;
          else this.wingRight = finNode;
          const fin = this.addMesh(MeshBuilder.CreateBox(`kpfm_${s}`, { width: 1.15, height: 0.08, depth: 0.56 }, this.scene), finNode, softGlw);
          fin.position.set(s * 0.55, 0, -0.06);
          fin.rotation.y = -s * 0.28;
        }
        // Sweeping Whale Fluke Tail!
        const tail = new TransformNode('kpTail', this.scene);
        tail.parent = root;
        tail.position.set(0, 0.96, -0.78);
        this.tailGroup = tail;
        for (const s of [-1, 1]) {
          const fluke = this.addMesh(MeshBuilder.CreateBox(`kpfl_${s}`, { width: 0.54, height: 0.08, depth: 0.42 }, this.scene), tail, softGlw);
          fluke.position.set(s * 0.28, 0.04, -0.24);
          fluke.rotation.y = s * 0.45;
        }
        break;
      }

      // 8. 聆音白泽兽 (Sacred Bai Ze Lion-Hound)
      case 'baize':
      default: {
        const torso = this.addMesh(MeshBuilder.CreateSphere('bzTorso', { diameterX: 1.0, diameterY: 0.96, diameterZ: 1.08, segments: 14 }, this.scene), root, pri, true);
        torso.position.set(0, 0.58, 0);
        // Fluffy Cloud Mane + Golden Bell!
        const mane = this.addMesh(MeshBuilder.CreateTorus('bzMane', { diameter: 0.98, thickness: 0.26, tessellation: 14 }, this.scene), root, sec, true);
        mane.position.set(0, 0.92, 0.22);
        mane.rotation.x = 0.72;
        const bell = this.addMesh(MeshBuilder.CreateSphere('bzBell', { diameter: 0.24 }, this.scene), root, acc);
        bell.position.set(0, 0.62, 0.54);
        const head = new TransformNode('bzHeadNode', this.scene);
        head.parent = root;
        head.position.set(0, 1.24, 0.2);
        this.headNode = head;
        this.addMesh(MeshBuilder.CreateSphere('bzHead', { diameterX: 0.94, diameterY: 0.86, diameterZ: 0.9, segments: 14 }, this.scene), head, pri, true);
        addCuteEyes(head, 0.04, 0.4, 0.22, 'starry', '#4ce0ff');
        // Sacred Glowing Third Wisdom Eye on Forehead!
        const thirdEye = this.addMesh(MeshBuilder.CreateSphere('bzThirdEye', { diameterX: 0.14, diameterY: 0.22, diameterZ: 0.08 }, this.scene), head, glw);
        thirdEye.position.set(0, 0.26, 0.42);
        // Twin Jade Antlers + Floating Wisdom Halo
        for (const s of [-1, 1]) {
          const horn = this.addMesh(MeshBuilder.CreateCylinder(`bzh_${s}`, { diameterTop: 0.03, diameterBottom: 0.14, height: 0.56, tessellation: 6 }, this.scene), head, acc, true);
          horn.position.set(s * 0.3, 0.48, 0);
          horn.rotation.z = -s * 0.32;
        }
        this.orbitProp = new TransformNode('bzHalo', this.scene);
        this.orbitProp.parent = head;
        this.orbitProp.position.set(0, 0.58, -0.05);
        this.addMesh(MeshBuilder.CreateTorus('bzHaloRing', { diameter: 0.72, thickness: 0.06, tessellation: 22 }, this.scene), this.orbitProp, glw);
        const tail = new TransformNode('bzTail', this.scene);
        tail.parent = root;
        tail.position.set(0, 0.56, -0.5);
        this.tailGroup = tail;
        const tCloud = this.addMesh(MeshBuilder.CreateSphere('bzTCloud', { diameter: 0.42 }, this.scene), tail, sec);
        tCloud.position.set(0, 0.24, -0.18);
        break;
      }
    }

    // ==================== Unique Per-Species 3D Silhouette Accessories (No 2 Identical Silhouettes!) ====================
    const headAnchor = this.headNode ?? root;
    const headTopY = this.headNode ? 0.52 : 1.55;
    switch (speciesId) {
      case 'qingzhu': {
        // Bamboo leaf sprout hat on head
        const stem = this.addMesh(MeshBuilder.CreateCylinder('sp_stem', { diameter: 0.06, height: 0.36 }, this.scene), headAnchor, acc);
        stem.position.set(0, headTopY + 0.14, 0);
        for (const s of [-1, 1]) {
          const leaf = this.addMesh(MeshBuilder.CreateBox(`sp_leaf_${s}`, { width: 0.34, height: 0.04, depth: 0.14 }, this.scene), headAnchor, sec);
          leaf.position.set(s * 0.18, headTopY + 0.28, 0);
          leaf.rotation.z = s * 0.35;
        }
        break;
      }
      case 'xingchen': {
        // Floating crescent moon starlight wand
        const moon = this.addMesh(MeshBuilder.CreateTorus('sp_moon', { diameter: 0.34, thickness: 0.07, tessellation: 14 }, this.scene), headAnchor, glw);
        moon.position.set(0, headTopY + 0.22, 0);
        break;
      }
      case 'chier_fox': {
        // Oversized maple leaf headband
        const band = this.addMesh(MeshBuilder.CreateTorus('sp_band', { diameter: 0.55, thickness: 0.06 }, this.scene), headAnchor, acc);
        band.position.set(0, headTopY - 0.12, 0.08);
        break;
      }
      case 'shuangtang': {
        // Frosty pom-pom beanie cap + scarf
        const cap = this.addMesh(MeshBuilder.CreateCylinder('sp_cap', { diameterTop: 0.06, diameterBottom: 0.48, height: 0.42 }, this.scene), headAnchor, acc);
        cap.position.set(0, headTopY + 0.14, 0);
        const pom = this.addMesh(MeshBuilder.CreateSphere('sp_pom', { diameter: 0.18 }, this.scene), headAnchor, whiteShine);
        pom.position.set(0, headTopY + 0.38, 0);
        break;
      }
      case 'xiangguo': {
        // Acorn cap helmet
        const acorn = this.addMesh(MeshBuilder.CreateSphere('sp_acorn', { diameterX: 0.66, diameterY: 0.34, diameterZ: 0.66 }, this.scene), headAnchor, sec);
        acorn.position.set(0, headTopY + 0.04, 0);
        break;
      }
      case 'shanhu': {
        // Twin coral branch antennae
        for (const s of [-1, 1]) {
          const ant = this.addMesh(MeshBuilder.CreateCylinder(`sp_cor_${s}`, { diameterTop: 0.08, diameterBottom: 0.05, height: 0.48 }, this.scene), headAnchor, acc);
          ant.position.set(s * 0.24, headTopY + 0.18, 0.06);
          ant.rotation.z = -s * 0.42;
        }
        break;
      }
      case 'nuanlu': {
        // Red samurai scarf + forehead charm
        const scarf = this.addMesh(MeshBuilder.CreateTorus('sp_scarf', { diameter: 0.72, thickness: 0.12 }, this.scene), root, acc);
        scarf.position.set(0, 0.86, 0.08);
        break;
      }
      case 'cuiyu': {
        // Triple emerald crest feathers
        for (const s of [-1, 0, 1]) {
          const pl = this.addMesh(MeshBuilder.CreateBox(`sp_pl_${s}`, { width: 0.08, height: 0.44, depth: 0.12 }, this.scene), headAnchor, glw);
          pl.position.set(s * 0.14, headTopY + 0.2, -0.05);
          pl.rotation.z = -s * 0.28;
        }
        break;
      }
      case 'fengling': {
        // Floating jade wind-chime bell
        const bell = this.addMesh(MeshBuilder.CreateCylinder('sp_bell', { diameterTop: 0.12, diameterBottom: 0.28, height: 0.24 }, this.scene), root, glw);
        bell.position.set(0, 0.78, 0.54);
        break;
      }
      case 'hupo_gui': {
        // Hexagonal amber shell dome on back
        const shell = this.addMesh(MeshBuilder.CreateCylinder('sp_shell', { diameterTop: 0.72, diameterBottom: 1.02, height: 0.36, tessellation: 6 }, this.scene), root, acc, true);
        shell.position.set(0, 0.72, -0.34);
        shell.rotation.x = -0.35;
        break;
      }
      case 'shuangyue': {
        // Twin frost crystal ears
        for (const s of [-1, 1]) {
          const ear = this.addMesh(MeshBuilder.CreatePolyhedron(`sp_ice_${s}`, { type: 1, size: 0.18 }, this.scene), headAnchor, glw);
          ear.position.set(s * 0.34, headTopY + 0.18, 0);
        }
        break;
      }
      case 'chiyan_shi': {
        // Blazing spiked lion mane ring
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const sp = this.addMesh(MeshBuilder.CreateCylinder(`sp_mane_${i}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.32 }, this.scene), headAnchor, acc);
          sp.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.42 + 0.08, 0.02);
          sp.rotation.z = a - Math.PI / 2;
        }
        break;
      }
      case 'qingci_li': {
        // Flowing ribbon dorsal fin
        const fin = this.addMesh(MeshBuilder.CreateBox('sp_fin', { width: 0.08, height: 0.56, depth: 0.72 }, this.scene), root, glw);
        fin.position.set(0, 1.08, -0.1);
        break;
      }
      case 'senling_lu': {
        // Branching emerald deer antlers
        for (const s of [-1, 1]) {
          const br = this.addMesh(MeshBuilder.CreateCylinder(`sp_ant_${s}`, { diameterTop: 0.03, diameterBottom: 0.09, height: 0.65 }, this.scene), headAnchor, acc);
          br.position.set(s * 0.28, headTopY + 0.26, 0);
          br.rotation.z = -s * 0.36;
        }
        break;
      }
      case 'xingyuan_jelly': {
        // Translucent glowing umbrella dome
        const dome = this.addMesh(MeshBuilder.CreateSphere('sp_umb', { diameterX: 1.35, diameterY: 0.52, diameterZ: 1.35 }, this.scene), headAnchor, softGlw);
        dome.position.set(0, headTopY + 0.12, 0);
        break;
      }
      case 'leiming_wolf': {
        // Twin lightning bolt shoulder fins
        for (const s of [-1, 1]) {
          const bolt = this.addMesh(MeshBuilder.CreateBox(`sp_bolt_${s}`, { width: 0.12, height: 0.52, depth: 0.24 }, this.scene), root, glw);
          bolt.position.set(s * 0.58, 0.92, 0);
          bolt.rotation.z = -s * 0.48;
        }
        break;
      }
      case 'youming_feng': {
        // Amethyst floating twin void crescents
        for (const s of [-1, 1]) {
          const cr = this.addMesh(MeshBuilder.CreateTorus(`sp_void_${s}`, { diameter: 0.52, thickness: 0.06 }, this.scene), root, glw);
          cr.position.set(s * 0.75, 1.15, -0.2);
          cr.rotation.y = s * 0.6;
        }
        break;
      }
      case 'xingqiong_long': {
        // Triple tilted cosmic astrolabe rings around body
        const astro = this.addMesh(MeshBuilder.CreateTorus('sp_astro', { diameter: 1.65, thickness: 0.055, tessellation: 28 }, this.scene), root, glw);
        astro.position.set(0, 0.95, 0);
        astro.rotation.set(0.55, 0.25, 0.4);
        break;
      }
      case 'jiutian_huang': {
        // Radiant golden solar crown + twin flame tails
        const sun = this.addMesh(MeshBuilder.CreateTorus('sp_sun', { diameter: 1.45, thickness: 0.075, tessellation: 24 }, this.scene), root, glw);
        sun.position.set(0, 1.25, -0.42);
        sun.rotation.x = Math.PI * 0.5;
        break;
      }
      default:
        break;
    }

    // ==================== 1★ / 2★ / 3★ 3D Evolutionary Form & Rarity Flair ====================
    const rarityColor = LITTLE_LEGEND_RARITY_META[spec.rarity].color;
    const starScale = this.starLevel === 3 ? 1.22 : this.starLevel === 2 ? 1.1 : 1.0;
    root.scaling.setAll(starScale);

    const isHighRarity = spec.rarity === 'epic' || spec.rarity === 'legendary';
    const crownMat = this.pbr('starCrown', this.starLevel === 3 ? '#ffd866' : rarityColor, 0.85, 0.18, this.starLevel === 3 ? '#ffe680' : rarityColor);
    const starGlowMat = this.glow('starGlow', this.starLevel === 3 ? '#ffe680' : rarityColor, 0.92);

    // 2★+: Sculpted 3D Celestial Crown / Crest + Orbiting Starlight Gem
    if (this.starLevel >= 2 || isHighRarity) {
      const crestParent = this.headNode ?? root;
      const crestY = this.headNode ? 0.56 : 1.65;
      if (this.starLevel >= 2) {
        const crownRing = this.addMesh(
          MeshBuilder.CreateTorus('llStarCrownBase', { diameter: 0.42, thickness: 0.055, tessellation: 16 }, this.scene),
          crestParent,
          crownMat,
        );
        crownRing.position.set(0, crestY, 0.02);
        const spikes = this.starLevel === 3 ? 5 : 3;
        for (let i = 0; i < spikes; i++) {
          const ang = (i / spikes) * Math.PI * 2;
          const sp = this.addMesh(
            MeshBuilder.CreateCylinder(`llCrownSp_${i}`, { diameterTop: 0.015, diameterBottom: 0.075, height: this.starLevel === 3 ? 0.26 : 0.18, tessellation: 5 }, this.scene),
            crestParent,
            crownMat,
          );
          sp.position.set(Math.cos(ang) * 0.17, crestY + 0.1, Math.sin(ang) * 0.17 + 0.02);
        }
      }

      // Orbiting Starlight Halo Node
      const haloNode = new TransformNode('llStarHaloNode', this.scene);
      haloNode.parent = root;
      haloNode.position.set(0, 1.05, 0);
      this.starHaloNode = haloNode;

      const orbCount = this.starLevel === 3 ? (spec.rarity === 'legendary' ? 4 : 3) : this.starLevel === 2 ? 2 : 1;
      for (let i = 0; i < orbCount; i++) {
        const ang = (i / orbCount) * Math.PI * 2;
        const orb = this.addMesh(
          MeshBuilder.CreatePolyhedron(`llStarOrb_${i}`, { type: 1, size: this.starLevel === 3 ? 0.11 : 0.085 }, this.scene),
          haloNode,
          starGlowMat,
        );
        const rad = this.starLevel === 3 ? 0.96 : 0.82;
        orb.position.set(Math.cos(ang) * rad, Math.sin(ang * 2) * 0.18, Math.sin(ang) * rad);
      }

      // 3★ or Legendary: Radiant Divine Back-Halo Ring & Sweeping Energy Feathers!
      if (this.starLevel === 3 || spec.rarity === 'legendary') {
        const backHalo = this.addMesh(
          MeshBuilder.CreateTorus('llDivineBackHalo', { diameter: this.starLevel === 3 ? 1.52 : 1.28, thickness: 0.055, tessellation: 28 }, this.scene),
          root,
          starGlowMat,
        );
        backHalo.position.set(0, 1.15, -0.52);
        backHalo.rotation.x = Math.PI * 0.5;
        if (this.starLevel === 3) {
          for (const side of [-1, 1]) {
            for (let f = 0; f < 3; f++) {
              const feather = this.addMesh(
                MeshBuilder.CreateBox(`llStarWing_${side}_${f}`, { width: 0.58 - f * 0.09, height: 0.1, depth: 0.16 }, this.scene),
                root,
                f === 0 ? starGlowMat : crownMat,
              );
              feather.position.set(side * (0.68 + f * 0.1), 1.18 - f * 0.2, -0.44 - f * 0.06);
              feather.rotation.z = side * (0.42 - f * 0.16);
              feather.rotation.y = -side * 0.28;
            }
          }
        }
      }
    }
  }

  public moveTo(x: number, z: number, clampRadius = 12.2): void {
    const distFromOrigin = Math.hypot(x, z);
    let tx = x;
    let tz = z;
    if (distFromOrigin > clampRadius) {
      tx = (x / distFromOrigin) * clampRadius;
      tz = (z / distFromOrigin) * clampRadius;
    }
    this.targetPos = new Vector3(tx, 0.08, tz);
    this.moveMarker.position.set(tx, 0.14, tz);
    this.moveMarker.scaling.setAll(1.0);
    this.moveMarker.isVisible = true;
    this.markerTimer = 0.55;
  }

  public teleportTo(x: number, z: number, facingRad?: number): void {
    this.targetPos = null;
    this.isMoving = false;
    this.root.position.set(x, 0.08, z);
    if (facingRad !== undefined) {
      this.root.rotation.y = facingRad;
    }
  }

  public triggerEmote(): void {
    if (this.knockedOut) return;
    this.emoteTimer = 1.25;
  }

  /**
   * Authentic TFT / 金铲铲之战 Tactician Hit Reaction:
   * - Stagger backwards recoil, body flinch tilt, rapid shiver shake, crimson emissive hit flash,
   *   and spinning 3D dizzy stars overhead!
   * - If `isFatal === true`, plays a dramatic knockout slump posture until match resets.
   */
  public triggerHurt(damage: number, isFatal = false): void {
    this.emoteTimer = 0;
    this.hurtDuration = isFatal ? 1.25 : Math.min(0.95, 0.58 + damage * 0.025);
    this.hurtTimer = this.hurtDuration;
    this.hurtIntensity = Math.min(1.65, 0.8 + damage * 0.045);
    if (isFatal) {
      this.knockedOut = true;
      this.targetPos = null;
      this.isMoving = false;
    }
  }

  public clearKnockout(): void {
    this.knockedOut = false;
    this.hurtTimer = 0;
    this.applyHurtEmissive(0);
    this.dizzyStarsGroup.setEnabled(false);
    this.bodyGroup.position.set(0, 0, 0);
    this.bodyGroup.rotation.set(0, 0, 0);
  }

  private applyHurtEmissive(strength: number): void {
    if (strength <= 0.001) {
      if (!this.hurtFlashApplied) return;
      for (const [mat, orig] of this.bodyMatOriginals.entries()) {
        mat.emissiveColor = orig.clone();
      }
      this.hurtFlashApplied = false;
      return;
    }
    const redBoost = new Color3(0.92 * strength, 0.14 * strength, 0.16 * strength);
    for (const [mat, orig] of this.bodyMatOriginals.entries()) {
      mat.emissiveColor = orig.add(redBoost);
    }
    this.hurtFlashApplied = true;
  }

  public triggerCoinAbsorbPulse(): void {
    this.absorbPulseTimer = 0.26;
  }

  public getPosition(): Vector3 {
    return this.root.position;
  }

  public setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
    if (!visible) this.moveMarker.isVisible = false;
  }

  public update(dt: number): void {
    this.bobPhase += dt;

    if (this.markerTimer > 0) {
      this.markerTimer -= dt;
      const t = Math.max(0, this.markerTimer / 0.55);
      this.moveMarker.scaling.setAll(0.4 + t * 0.75);
      this.moveMarkerMat.alpha = t;
      if (this.markerTimer <= 0) {
        this.moveMarker.isVisible = false;
      }
    }

    if (this.targetPos) {
      const dx = this.targetPos.x - this.root.position.x;
      const dz = this.targetPos.z - this.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.14) {
        this.root.position.x = this.targetPos.x;
        this.root.position.z = this.targetPos.z;
        this.targetPos = null;
        this.isMoving = false;
      } else {
        this.isMoving = true;
        const step = Math.min(dist, this.speed * dt);
        this.root.position.x += (dx / dist) * step;
        this.root.position.z += (dz / dist) * step;
        this.root.rotation.y = Math.atan2(dx, dz);
      }
    } else {
      this.isMoving = false;
    }

    // Species-differentiated idle poses, hurt stagger reaction, wing flaps, tail wags & signature emotes!
    const arch = LITTLE_LEGEND_MAP[this.speciesId]?.archetype ?? 'baize';
    const isHoverSpecies = arch === 'zhuque' || arch === 'kunpeng' || arch === 'qinglong';

    if (this.hurtTimer > 0) {
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      const t = 1 - this.hurtTimer / Math.max(0.01, this.hurtDuration); // 0 -> 1
      const impactEnv = Math.sin(t * Math.PI); // peaks mid-recoil, eases back smoothly
      const shake = Math.sin(t * Math.PI * 10) * (1 - t) * 0.24 * this.hurtIntensity;
      this.bodyGroup.position.x = shake;
      this.bodyGroup.position.z = -impactEnv * 0.42 * this.hurtIntensity;
      this.bodyGroup.position.y = Math.sin(t * Math.PI) * 0.38 * this.hurtIntensity;
      this.bodyGroup.rotation.x = -impactEnv * 0.56 * this.hurtIntensity;
      this.bodyGroup.rotation.z = shake * 1.35;
      this.bodyGroup.rotation.y = Math.sin(t * Math.PI * 4) * 0.22;

      const flashPulse = Math.max(0, Math.sin(t * Math.PI * 4) * (1 - t * 0.7));
      this.applyHurtEmissive(flashPulse);
      this.dizzyStarsGroup.setEnabled(true);
      this.dizzyStarsGroup.rotation.y += dt * 7.8;
      this.dizzyStarsGroup.position.y = 1.95 + Math.sin(this.bobPhase * 12) * 0.08;
    } else if (this.knockedOut) {
      this.applyHurtEmissive(0);
      this.bodyGroup.position.set(0, -0.18, -0.12);
      this.bodyGroup.rotation.set(0.82, 0, Math.sin(this.bobPhase * 2.2) * 0.06);
      this.dizzyStarsGroup.setEnabled(true);
      this.dizzyStarsGroup.rotation.y += dt * 4.5;
      this.dizzyStarsGroup.position.y = 1.45;
    } else if (this.emoteTimer > 0) {
      this.applyHurtEmissive(0);
      this.dizzyStarsGroup.setEnabled(false);
      this.bodyGroup.position.x = 0;
      this.bodyGroup.position.z = 0;
      this.bodyGroup.rotation.x = 0;
      this.emoteTimer -= dt;
      if (arch === 'kunpeng') {
        this.bodyGroup.rotation.z += dt * 9.5;
        this.bodyGroup.position.y = 0.4 + Math.abs(Math.sin(this.bobPhase * 8)) * 0.55;
      } else {
        this.bodyGroup.rotation.y += dt * 10.5;
        this.bodyGroup.position.y = Math.abs(Math.sin(this.bobPhase * 12)) * 0.72;
      }
    } else {
      this.applyHurtEmissive(0);
      this.dizzyStarsGroup.setEnabled(false);
      this.bodyGroup.position.x = 0;
      this.bodyGroup.position.z = 0;
      this.bodyGroup.rotation.x = 0;
      this.bodyGroup.rotation.y = 0;
      this.bodyGroup.rotation.z = 0;
      const freq = this.isMoving ? 13 : isHoverSpecies ? 2.8 : 3.6;
      const amp = this.isMoving ? 0.24 : isHoverSpecies ? 0.2 : 0.08;
      this.bodyGroup.position.y = (isHoverSpecies ? 0.22 : 0) + Math.abs(Math.sin(this.bobPhase * freq)) * amp;
    }

    // Head playful tilt / nod
    if (this.headNode) {
      this.headNode.rotation.z = Math.sin(this.bobPhase * 2.2) * (arch === 'jiuweihu' ? 0.14 : 0.07);
      this.headNode.rotation.x = Math.sin(this.bobPhase * 3.0) * 0.05;
    }
    // Wing / Fin flapping for Zhuque & Kunpeng
    if (this.wingLeft && this.wingRight) {
      const flapSpeed = this.emoteTimer > 0 ? 18 : arch === 'zhuque' ? 8.5 : 3.6;
      const flapAmp = arch === 'zhuque' ? 0.45 : 0.28;
      const angle = Math.sin(this.bobPhase * flapSpeed) * flapAmp;
      this.wingLeft.rotation.z = angle;
      this.wingRight.rotation.z = -angle;
    }
    // Tail graceful sway / wag
    if (this.tailGroup) {
      this.tailGroup.rotation.y = Math.sin(this.bobPhase * (this.isMoving ? 10 : 3.8)) * 0.26;
    }
    // Orbiting dragon pearl / fox orb / wisdom halo
    if (this.orbitProp) {
      this.orbitProp.rotation.y += dt * 2.4;
    }
    // 2★ / 3★ Starlight Halo rotation
    if (this.starHaloNode) {
      this.starHaloNode.rotation.y += dt * (this.starLevel === 3 ? 2.6 : 1.7);
      this.starHaloNode.position.y = 1.05 + Math.sin(this.bobPhase * 3.2) * 0.08;
    }
    // Authentic TFT Win-Streak Rising Fire Embers (no spinning rings — clean rising flames & sparks!)
    if (this.streakTier > 0) {
      const maxRise = this.streakTier === 3 ? 2.45 : this.streakTier === 2 ? 1.95 : 1.45;
      const activeCount = this.streakTier === 3 ? this.streakEmbers.length : this.streakTier === 2 ? 14 : 10;
      for (let i = 0; i < this.streakEmbers.length; i++) {
        const e = this.streakEmbers[i];
        const visible = i < activeCount;
        e.mesh.isVisible = visible;
        if (!visible) continue;
        const prog = ((this.bobPhase * e.speed * 0.45 + e.phase) % 1.0 + 1.0) % 1.0;
        const driftAng = e.angle + Math.sin(this.bobPhase * 2.2 + i) * 0.25;
        const r = e.radius * (1.0 - prog * 0.42);
        e.mesh.position.set(Math.cos(driftAng) * r, 0.14 + prog * maxRise, Math.sin(driftAng) * r);
        const env = Math.sin(prog * Math.PI);
        const tierBoost = this.streakTier === 3 ? 1.25 : this.streakTier === 2 ? 1.05 : 0.85;
        if (e.isCore) {
          const sx = Math.max(0.01, env * tierBoost * (1.1 - prog * 0.45));
          const sy = Math.max(0.01, env * tierBoost * (1.2 + prog * 0.55));
          e.mesh.scaling.set(sx, sy, sx);
        } else {
          e.mesh.scaling.setAll(Math.max(0.01, env * tierBoost));
          e.mesh.rotation.y += dt * 4.2;
        }
      }
    }
    // Taotie happy chomp jaw animation!
    if (this.jawNode) {
      this.jawNode.scaling.y = 0.75 + Math.abs(Math.sin(this.bobPhase * (this.emoteTimer > 0 ? 16 : 4.2))) * 0.55;
    }

    // Authentic TFT Win-Streak Growth: Tactician grows noticeably larger during win streaks!
    const streakScale =
      this.streakTier === 3 ? 1.34 : this.streakTier === 2 ? 1.23 : this.streakTier === 1 ? 1.13 : 1.0;
    if (this.absorbPulseTimer > 0) {
      this.absorbPulseTimer = Math.max(0, this.absorbPulseTimer - dt);
      const p = Math.sin((this.absorbPulseTimer / 0.26) * Math.PI);
      const s = streakScale * (1.0 + p * 0.22);
      this.bodyGroup.scaling.set(s, streakScale * (1.0 + p * 0.16), s);
    } else {
      this.bodyGroup.scaling.setAll(streakScale);
    }
  }

  public dispose(): void {
    this.moveMarker.dispose();
    this.moveMarkerMat.dispose();
    this.root.dispose(false, true);
  }
}
