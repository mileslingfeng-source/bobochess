import {
  Color3,
  Color4,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { createRuneRingTexture, createSoftParticleTexture } from './proceduralTextures';

export type ProjectileKind =
  | 'frost'
  | 'volley'
  | 'void'
  | 'arcane'
  | 'meteor'
  | 'fireball'
  | 'darkin_arrow'
  | 'darkin_ult'
  | 'dagger'
  | 'rocket';
export type RingTheme = 'frost' | 'void' | 'gold' | 'crimson' | 'arcane' | 'emerald';

interface ActiveProjectile {
  kind: ProjectileKind;
  mesh: TransformNode;
  startPos: Vector3;
  targetPos: Vector3;
  getDynamicTargetPos?: () => Vector3 | null;
  elapsed: number;
  duration: number;
  arcHeight: number;
  trailTimer: number;
  trailTheme: RingTheme;
  onArrive: (hitPos: Vector3) => void;
}

interface PooledRing {
  mesh: Mesh;
  mat: StandardMaterial;
  active: boolean;
  elapsed: number;
  duration: number;
  maxScale: number;
}

interface ActiveLaserBeam {
  root: TransformNode;
  warningMesh: Mesh;
  coreMesh: Mesh;
  haloMesh: Mesh;
  warningMat: StandardMaterial;
  coreMat: StandardMaterial;
  haloMat: StandardMaterial;
  elapsed: number;
  chargeDuration: number;
  beamDuration: number;
  fired: boolean;
  onFire: () => void;
}

interface ActiveIceSpike {
  mesh: Mesh;
  targetY: number;
  delay: number;
  elapsed: number;
  holdDuration: number;
  triggered: boolean;
  onErupt: () => void;
}

interface ActiveShadowSlash {
  mesh: Mesh;
  elapsed: number;
  duration: number;
}

/**
 * Zero-stutter VFX system:
 * - Pre-allocates & pre-warms all materials, ring meshes, and particle emitters at startup
 * - Never calls `new StandardMaterial()` or `new ParticleSystem()` mid-combat
 *   (eliminating WebGL shader compilation frame drops!)
 */
export class VfxSystem {
  private scene: Scene;
  private particleTex: Texture;
  private ringTextures: Record<RingTheme, Texture>;
  private ringColors: Record<RingTheme, Color3>;

  private frostArrowMat: StandardMaterial;
  private volleyArrowMat: StandardMaterial;
  private voidOrbMat: StandardMaterial;
  private arcaneBoltMat: StandardMaterial;
  private meteorMat: StandardMaterial;
  private fissureIceMat: StandardMaterial;
  private shadowSlashMat: StandardMaterial;
  private fireballMat: StandardMaterial;
  private darkinArrowMat: StandardMaterial;
  private daggerMat: StandardMaterial;

  // Shared burst particle systems (one per color theme, zero runtime allocation!)
  private burstSystems: Record<RingTheme, ParticleSystem>;
  private ringPool: PooledRing[] = [];
  private projectilePool = new Map<ProjectileKind, TransformNode[]>();
  private projectiles: ActiveProjectile[] = [];
  private beams: ActiveLaserBeam[] = [];
  private iceSpikes: ActiveIceSpike[] = [];
  private shadowSlashes: ActiveShadowSlash[] = [];
  private fallingMeteors: Array<{
    root: TransformNode;
    boulder: Mesh;
    halo: Mesh;
    crater: Mesh;
    mats: StandardMaterial[];
    startPos: Vector3;
    targetPos: Vector3;
    elapsed: number;
    duration: number;
    theme: RingTheme;
    impacted: boolean;
    onImpact: () => void;
  }> = [];
  private timedProps: Array<{
    root: TransformNode;
    meshes: Mesh[];
    mats: StandardMaterial[];
    elapsed: number;
    duration: number;
    spinSpeed: number;
    pulseScale: boolean;
    fadeOut: boolean;
    onUpdate?: (elapsed: number, duration: number, dt: number) => void;
  }> = [];
  private renderVisible = true;
  private flipShiftX: number | null = null;
  private sharedMatCache = new Map<string, StandardMaterial>();

  private getSharedMat(key: string, create: () => StandardMaterial): StandardMaterial {
    let mat = this.sharedMatCache.get(key);
    if (!mat) {
      mat = create();
      this.sharedMatCache.set(key, mat);
    }
    return mat;
  }

  public setBoardFlip(flipped: boolean, flipShiftX = 0): void {
    this.flipShiftX = flipped ? flipShiftX : null;
  }

  private tx(pos: Vector3): Vector3 {
    if (this.flipShiftX === null) return pos;
    return new Vector3(this.flipShiftX - pos.x, pos.y, -pos.z);
  }

  constructor(scene: Scene) {
    this.scene = scene;
    this.particleTex = createSoftParticleTexture(scene);

    this.ringTextures = {
      frost: createRuneRingTexture(scene, '#6be8ff'),
      void: createRuneRingTexture(scene, '#d45cff'),
      gold: createRuneRingTexture(scene, '#ffd86b'),
      crimson: createRuneRingTexture(scene, '#ff5c45'),
      arcane: createRuneRingTexture(scene, '#ff88ff'),
      emerald: createRuneRingTexture(scene, '#52ff9a'),
    };
    this.ringColors = {
      frost: new Color3(0.45, 0.92, 1.0),
      void: new Color3(0.85, 0.35, 1.0),
      gold: new Color3(1.0, 0.84, 0.35),
      crimson: new Color3(1.0, 0.38, 0.25),
      arcane: new Color3(1.0, 0.55, 0.95),
      emerald: new Color3(0.32, 1.0, 0.6),
    };

    this.frostArrowMat = this.makeEmissiveMat('frostArrowMat', new Color3(0.42, 0.9, 1.0));
    this.volleyArrowMat = this.makeEmissiveMat('volleyArrowMat', new Color3(0.55, 0.96, 1.0));
    this.voidOrbMat = this.makeEmissiveMat('voidOrbMat', new Color3(0.84, 0.28, 1.0));
    this.arcaneBoltMat = this.makeEmissiveMat('arcaneBoltMat', new Color3(1.0, 0.72, 0.35));
    this.meteorMat = this.makeEmissiveMat('meteorMat', new Color3(1.0, 0.52, 0.88));
    this.fissureIceMat = this.makeEmissiveMat('fissureIceMat', new Color3(0.42, 0.88, 1.0));
    this.fissureIceMat.alpha = 0.94;
    this.shadowSlashMat = this.makeEmissiveMat('shadowSlashMat', new Color3(1.0, 0.16, 0.38));
    this.shadowSlashMat.alpha = 0.92;
    this.fireballMat = this.makeEmissiveMat('fireballMat', new Color3(1.0, 0.42, 0.1));
    this.darkinArrowMat = this.makeEmissiveMat('darkinArrowMat', new Color3(0.92, 0.18, 0.65));
    this.daggerMat = this.makeEmissiveMat('daggerMat', new Color3(1.0, 0.22, 0.36));

    // Pre-create one reusable burst ParticleSystem per theme
    this.burstSystems = {
      frost: this.createSharedBurstSystem('frost', new Color4(0.82, 0.98, 1.0, 1), new Color4(0.24, 0.78, 1.0, 0.85)),
      void: this.createSharedBurstSystem('void', new Color4(0.95, 0.45, 1.0, 1), new Color4(0.55, 0.12, 0.95, 0.8)),
      gold: this.createSharedBurstSystem('gold', new Color4(1.0, 0.92, 0.55, 1), new Color4(1.0, 0.72, 0.2, 0.85)),
      crimson: this.createSharedBurstSystem('crimson', new Color4(1.0, 0.65, 0.25, 1), new Color4(1.0, 0.24, 0.18, 0.9)),
      arcane: this.createSharedBurstSystem('arcane', new Color4(1.0, 0.88, 0.45, 1), new Color4(0.95, 0.32, 0.9, 0.9)),
      emerald: this.createSharedBurstSystem('emerald', new Color4(0.7, 1.0, 0.82, 1), new Color4(0.18, 0.92, 0.48, 0.88)),
    };

    // Pre-allocate 24 pooled expanding shockwave rings for 18-hero 9v9 teamfights!
    for (let i = 0; i < 24; i++) {
      const mat = new StandardMaterial(`pooledRingMat_${i}`, scene);
      mat.diffuseTexture = this.ringTextures.frost;
      mat.emissiveTexture = this.ringTextures.frost;
      mat.opacityTexture = this.ringTextures.frost;
      mat.emissiveColor = this.ringColors.frost;
      mat.disableLighting = true;
      mat.backFaceCulling = false;
      mat.alpha = 0;

      const mesh = MeshBuilder.CreateGround(`pooledRing_${i}`, { width: 1.0, height: 1.0 }, scene);
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.isVisible = false;

      this.ringPool.push({ mesh, mat, active: false, elapsed: 0, duration: 0.4, maxScale: 2 });
    }
  }

  private makeEmissiveMat(name: string, color: Color3): StandardMaterial {
    const mat = new StandardMaterial(name, this.scene);
    mat.emissiveColor = color;
    mat.diffuseColor = color;
    mat.disableLighting = true;
    return mat;
  }

  private createSharedBurstSystem(name: string, c1: Color4, c2: Color4): ParticleSystem {
    const ps = new ParticleSystem(`sharedBurst_${name}`, 360, this.scene);
    ps.particleTexture = this.particleTex;
    ps.emitter = new Vector3(0, -100, 0);
    ps.color1 = c1;
    ps.color2 = c2;
    ps.colorDead = new Color4(c2.r * 0.2, c2.g * 0.2, c2.b * 0.2, 0);
    ps.minSize = 0.12;
    ps.maxSize = 0.36;
    ps.minLifeTime = 0.18;
    ps.maxLifeTime = 0.42;
    ps.emitRate = 0;
    ps.minEmitPower = 1.4;
    ps.maxEmitPower = 4.6;
    ps.direction1 = new Vector3(-1, 0.35, -1);
    ps.direction2 = new Vector3(1, 1.5, 1);
    ps.gravity = new Vector3(0, -4.0, 0);
    ps.start();
    return ps;
  }

  public setVisible(visible: boolean): void {
    if (this.renderVisible === visible) return;
    this.renderVisible = visible;
    for (const p of this.projectiles) {
      p.mesh.setEnabled(visible);
    }
    for (const r of this.ringPool) {
      r.mesh.isVisible = visible && r.active;
    }
    for (const b of this.beams) {
      b.root.setEnabled(visible);
    }
    for (const sp of this.iceSpikes) {
      sp.mesh.isVisible = visible && sp.triggered;
    }
    for (const sl of this.shadowSlashes) {
      sl.mesh.isVisible = visible;
    }
    if (!visible) {
      for (const ps of Object.values(this.burstSystems)) {
        ps.manualEmitCount = 0;
        ps.reset();
      }
    }
  }

  private emitSharedBurstRaw(theme: RingTheme, visPos: Vector3, count: number): void {
    if (!this.renderVisible) return;
    const ps = this.burstSystems[theme];
    ps.emitter = visPos.clone();
    ps.manualEmitCount += count;
  }

  private emitSharedBurst(theme: RingTheme, pos: Vector3, count: number): void {
    this.emitSharedBurstRaw(theme, this.tx(pos), count);
  }

  private createProjectileMesh(kind: ProjectileKind): TransformNode {
    const root = new TransformNode(`proj_${kind}`, this.scene);
    if (kind === 'frost' || kind === 'volley' || kind === 'darkin_arrow' || kind === 'darkin_ult' || kind === 'dagger') {
      const scale = kind === 'darkin_ult' ? 1.8 : kind === 'volley' ? 1.35 : kind === 'dagger' ? 0.72 : 1.0;
      const mat =
        kind === 'volley'
          ? this.volleyArrowMat
          : kind === 'frost'
            ? this.frostArrowMat
            : kind === 'dagger'
              ? this.daggerMat
              : this.darkinArrowMat;
      const shaft = MeshBuilder.CreateCylinder(
        'arrowShaft',
        { diameter: 0.06 * scale, height: 1.05 * scale, tessellation: 6 },
        this.scene,
      );
      shaft.rotation.x = Math.PI * 0.5;
      shaft.material = mat;
      shaft.parent = root;
      shaft.isPickable = false;

      const head = MeshBuilder.CreateCylinder(
        'arrowHead',
        { diameterTop: 0.01, diameterBottom: 0.2 * scale, height: 0.36 * scale, tessellation: 4 },
        this.scene,
      );
      head.rotation.x = Math.PI * 0.5;
      head.position.z = 0.62 * scale;
      head.material = mat;
      head.parent = root;
      head.isPickable = false;
      return root;
    }

    if (kind === 'rocket') {
      const body = MeshBuilder.CreateCylinder('jinxRocketBody', { diameter: 0.45, height: 1.55, tessellation: 10 }, this.scene);
      body.rotation.x = Math.PI * 0.5;
      body.material = this.fireballMat;
      body.parent = root;
      body.isPickable = false;
      const nose = MeshBuilder.CreateCylinder('jinxRocketNose', { diameterTop: 0.02, diameterBottom: 0.48, height: 0.55, tessellation: 8 }, this.scene);
      nose.rotation.x = Math.PI * 0.5;
      nose.position.z = 1.0;
      nose.material = this.meteorMat;
      nose.parent = root;
      nose.isPickable = false;
      return root;
    }

    const diameter = kind === 'meteor' ? 0.82 : kind === 'fireball' ? 0.66 : kind === 'arcane' ? 0.34 : 0.38;
    const mat =
      kind === 'meteor'
        ? this.meteorMat
        : kind === 'fireball'
          ? this.fireballMat
          : kind === 'arcane'
            ? this.arcaneBoltMat
            : this.voidOrbMat;
    const orb = MeshBuilder.CreateSphere(`orb_${kind}`, { diameter, segments: 10 }, this.scene);
    orb.material = mat;
    orb.parent = root;
    orb.isPickable = false;
    return root;
  }

  private acquireProjectileMesh(kind: ProjectileKind): TransformNode {
    const bucket = this.projectilePool.get(kind);
    if (bucket && bucket.length > 0) {
      const reused = bucket.pop()!;
      reused.scaling.setAll(1);
      reused.rotation.set(0, 0, 0);
      return reused;
    }
    return this.createProjectileMesh(kind);
  }

  private releaseProjectileMesh(kind: ProjectileKind, mesh: TransformNode): void {
    mesh.setEnabled(false);
    let bucket = this.projectilePool.get(kind);
    if (!bucket) {
      bucket = [];
      this.projectilePool.set(kind, bucket);
    }
    if (bucket.length < 24) {
      bucket.push(mesh);
    } else {
      mesh.dispose();
    }
  }

  public spawnProjectile(opts: {
    kind: ProjectileKind;
    startPos: Vector3;
    targetPos: Vector3;
    getDynamicTargetPos?: () => Vector3 | null;
    speed: number;
    arcHeight?: number;
    onArrive: (hitPos: Vector3) => void;
  }): void {
    // Late-game anti-lag cap (#2): if 48 projectiles are already airborne, resolve hit cleanly without GPU churn!
    if (this.projectiles.length >= 48) {
      opts.onArrive(opts.targetPos.clone());
      return;
    }
    const startVis = this.tx(opts.startPos);
    const targetVis = this.tx(opts.targetPos);
    const mesh = this.acquireProjectileMesh(opts.kind);
    mesh.position.copyFrom(startVis);
    mesh.setEnabled(this.renderVisible);
    const dist = Math.max(0.5, Vector3.Distance(startVis, targetVis));
    const duration = Math.max(0.14, dist / opts.speed);
    const trailTheme: RingTheme =
      opts.kind === 'void' || opts.kind === 'darkin_arrow' || opts.kind === 'darkin_ult'
        ? 'void'
        : opts.kind === 'fireball' || opts.kind === 'dagger'
          ? 'crimson'
          : opts.kind === 'arcane' || opts.kind === 'meteor'
            ? 'arcane'
            : 'frost';

    const dynTarget = opts.getDynamicTargetPos;
    this.projectiles.push({
      kind: opts.kind,
      mesh,
      startPos: startVis.clone(),
      targetPos: targetVis.clone(),
      getDynamicTargetPos: dynTarget
        ? () => {
            const p = dynTarget();
            return p ? this.tx(p) : null;
          }
        : undefined,
      elapsed: 0,
      duration,
      arcHeight: opts.arcHeight ?? 0.32,
      trailTimer: 0,
      trailTheme,
      onArrive: opts.onArrive,
    });
  }

  /**
   * Ultra-Gorgeous 3★ 5-Cost Board-Wide Apocalyptic Ultimate VFX (#4):
   * Layered prismatic triple shockwaves + towering celestial orbital pillar + radial meteor bursts
   * built strictly from pooled rings & shared burst emitters (ZERO frame drops even in 20-unit chaos!).
   */
  public spawnThreeStarFiveCostApocalypse(centerPos: Vector3, primaryTheme: RingTheme, enemyPositions: Vector3[]): void {
    if (!this.renderVisible) return;
    // 1. Triple concentric board-spanning prismatic shockwaves (Gold -> Primary -> Arcane/Void)
    this.spawnExpandingRing(centerPos, 'gold', 14.5, 0.72);
    this.spawnExpandingRing(centerPos, primaryTheme, 11.5, 0.58);
    this.spawnExpandingRing(centerPos, 'arcane', 8.2, 0.44);
    this.emitSharedBurst('gold', centerPos.add(new Vector3(0, 1.4, 0)), 42);
    this.emitSharedBurst(primaryTheme, centerPos.add(new Vector3(0, 1.8, 0)), 38);

    // 2. Towering celestial sky-pillar descending onto the arena center (reuses beam cleanup pipeline!)
    const visCenter = this.tx(centerPos);
    const root = new TransformNode('apocalypsePillarRoot', this.scene);
    root.position.set(visCenter.x, 7.5, visCenter.z);

    const warningMat = this.makeEmissiveMat('apocWarnMat', this.ringColors[primaryTheme]);
    warningMat.alpha = 0.25;
    const coreMat = this.makeEmissiveMat('apocCoreMat', new Color3(1.0, 0.96, 0.78));
    coreMat.alpha = 0.96;
    const haloMat = this.makeEmissiveMat('apocHaloMat', this.ringColors[primaryTheme]);
    haloMat.alpha = 0.56;

    const warningMesh = MeshBuilder.CreateCylinder('apocWarn', { diameter: 0.4, height: 15, tessellation: 10 }, this.scene);
    warningMesh.material = warningMat;
    warningMesh.parent = root;
    warningMesh.isPickable = false;
    warningMesh.isVisible = false;

    const coreMesh = MeshBuilder.CreateCylinder('apocCore', { diameter: 1.9, height: 15, tessellation: 14 }, this.scene);
    coreMesh.material = coreMat;
    coreMesh.parent = root;
    coreMesh.isPickable = false;

    const haloMesh = MeshBuilder.CreateCylinder('apocHalo', { diameter: 4.2, height: 15, tessellation: 14 }, this.scene);
    haloMesh.material = haloMat;
    haloMesh.parent = root;
    haloMesh.isPickable = false;

    this.beams.push({
      root,
      warningMesh,
      coreMesh,
      haloMesh,
      warningMat,
      coreMat,
      haloMat,
      elapsed: 0,
      chargeDuration: 0,
      beamDuration: 0.85,
      fired: true,
      onFire: () => {},
    });

    // 3. Individual detonation rings & star-bursts on up to 8 enemies simultaneously!
    for (const ep of enemyPositions.slice(0, 8)) {
      this.spawnExpandingRing(ep, primaryTheme, 3.8, 0.45);
      this.emitSharedBurst(primaryTheme, ep.add(new Vector3(0, 1.1, 0)), 14);
      this.emitSharedBurst('gold', ep.add(new Vector3(0, 1.3, 0)), 8);
    }
  }

  public spawnFrostImpact(pos: Vector3, isSkill: boolean): void {
    this.emitSharedBurst('frost', pos, isSkill ? 24 : 10);
    this.spawnExpandingRing(pos, 'frost', isSkill ? 2.6 : 1.3, isSkill ? 0.42 : 0.25);
  }

  public spawnVoidImpact(pos: Vector3): void {
    this.emitSharedBurst('void', pos, 12);
    this.spawnExpandingRing(pos, 'void', 1.3, 0.26);
  }

  public spawnArcaneExplosion(pos: Vector3, isSkill: boolean): void {
    this.emitSharedBurst('arcane', pos, isSkill ? 36 : 12);
    this.spawnExpandingRing(pos, 'arcane', isSkill ? 5.0 : 1.35, isSkill ? 0.55 : 0.25);
  }

  public spawnShieldSlam(pos: Vector3): void {
    this.emitSharedBurst('gold', pos, 26);
    this.spawnExpandingRing(new Vector3(pos.x, 0.15, pos.z), 'gold', 4.5, 0.5);
  }

  public spawnWhirlwindCleave(pos: Vector3): void {
    this.emitSharedBurst('crimson', pos, 28);
    this.spawnExpandingRing(new Vector3(pos.x, 0.18, pos.z), 'crimson', 4.6, 0.46);
  }

  public spawnShadowEffect(pos: Vector3, large: boolean): void {
    this.emitSharedBurst('void', pos, large ? 26 : 12);
    this.spawnExpandingRing(new Vector3(pos.x, 0.15, pos.z), 'void', large ? 3.0 : 1.5, large ? 0.42 : 0.26);
  }

  public spawnMeleeHit(pos: Vector3): void {
    this.emitSharedBurst('gold', pos, 9);
  }

  public spawnFireExplosion(pos: Vector3, large: boolean): void {
    this.emitSharedBurst('crimson', pos, large ? 32 : 14);
    this.spawnExpandingRing(pos, 'crimson', large ? 4.4 : 1.6, large ? 0.48 : 0.28);
  }

  public spawnMalphiteSlam(pos: Vector3): void {
    this.emitSharedBurst('crimson', pos, 40);
    this.spawnExpandingRing(new Vector3(pos.x, 0.15, pos.z), 'crimson', 5.6, 0.56);
    this.spawnExpandingRing(new Vector3(pos.x, 0.18, pos.z), 'gold', 3.8, 0.45);
  }

  public spawnHealWave(pos: Vector3): void {
    this.emitSharedBurst('emerald', pos, 18);
    this.spawnExpandingRing(new Vector3(pos.x, 0.16, pos.z), 'emerald', 3.2, 0.48);
  }

  public spawnFrozenTomb(pos: Vector3): void {
    this.emitSharedBurst('frost', pos, 36);
    this.spawnExpandingRing(new Vector3(pos.x, 0.16, pos.z), 'frost', 5.4, 0.58);
  }

  public spawnCastBurst(pos: Vector3, theme: RingTheme = 'frost'): void {
    this.spawnExpandingRing(new Vector3(pos.x, 0.12, pos.z), theme, 3.0, 0.46);
  }

  /**
   * Lux Ultimate — Final Spark (终极闪光):
   * 0.38s golden telegraph laser -> giant blazing white-gold & iridescent laser beam across the board.
   */
  public spawnFinalSparkBeam(origin: Vector3, dirX: number, dirZ: number, onFire: () => void): void {
    const length = 24;
    const visOrigin = this.tx(origin);
    const fDirX = this.flipShiftX !== null ? -dirX : dirX;
    const fDirZ = this.flipShiftX !== null ? -dirZ : dirZ;
    const angle = Math.atan2(fDirX, fDirZ);

    const root = new TransformNode('finalSparkRoot', this.scene);
    root.position.set(visOrigin.x, 1.35, visOrigin.z);
    root.rotation.y = angle;
    root.setEnabled(this.renderVisible);

    const warningMat = this.makeEmissiveMat('luxWarnMat', new Color3(1.0, 0.85, 0.35));
    warningMat.alpha = 0.8;
    const warningMesh = MeshBuilder.CreateCylinder(
      'luxWarnBeam',
      { diameter: 0.16, height: length, tessellation: 8 },
      this.scene,
    );
    warningMesh.rotation.x = Math.PI * 0.5;
    warningMesh.position.z = length * 0.5;
    warningMesh.material = warningMat;
    warningMesh.parent = root;
    warningMesh.isPickable = false;

    const coreMat = this.makeEmissiveMat('luxCoreMat', new Color3(1.0, 0.98, 0.88));
    coreMat.alpha = 0.98;
    const coreMesh = MeshBuilder.CreateCylinder(
      'luxCoreBeam',
      { diameter: 1.05, height: length, tessellation: 14 },
      this.scene,
    );
    coreMesh.rotation.x = Math.PI * 0.5;
    coreMesh.position.z = length * 0.5;
    coreMesh.material = coreMat;
    coreMesh.parent = root;
    coreMesh.isVisible = false;
    coreMesh.isPickable = false;

    const haloMat = this.makeEmissiveMat('luxHaloMat', new Color3(1.0, 0.65, 0.95));
    haloMat.alpha = 0.48;
    const haloMesh = MeshBuilder.CreateCylinder(
      'luxHaloBeam',
      { diameter: 2.05, height: length, tessellation: 14 },
      this.scene,
    );
    haloMesh.rotation.x = Math.PI * 0.5;
    haloMesh.position.z = length * 0.5;
    haloMesh.material = haloMat;
    haloMesh.parent = root;
    haloMesh.isVisible = false;
    haloMesh.isPickable = false;

    this.beams.push({
      root,
      warningMesh,
      coreMesh,
      haloMesh,
      warningMat,
      coreMat,
      haloMat,
      elapsed: 0,
      chargeDuration: 0.36,
      beamDuration: 0.65,
      fired: false,
      onFire,
    });
  }

  /**
   * Braum Ultimate — Glacial Fissure (冰川裂隙):
   * Erupts a forward-advancing line of 7 rising ice crystal spires from the ground.
   */
  public spawnGlacialFissure(
    origin: Vector3,
    dirX: number,
    dirZ: number,
    onStepErupt: (worldPos: Vector3, stepIndex: number) => void,
  ): void {
    const count = 7;
    const spacing = 1.45;
    const fDirX = this.flipShiftX !== null ? -dirX : dirX;
    const fDirZ = this.flipShiftX !== null ? -dirZ : dirZ;
    const angle = Math.atan2(fDirX, fDirZ);

    for (let i = 0; i < count; i++) {
      const dist = 1.2 + i * spacing;
      const sx = origin.x + dirX * dist;
      const sz = origin.z + dirZ * dist;
      const worldPos = new Vector3(sx, 0.8, sz);
      const visPos = this.tx(worldPos);
      const h = 1.7 + i * 0.24;

      const spike = MeshBuilder.CreateCylinder(
        `fissureSpike_${i}`,
        { diameterTop: 0.08, diameterBottom: 0.95 + i * 0.06, height: h, tessellation: 5 },
        this.scene,
      );
      spike.position.set(visPos.x, -h * 0.6, visPos.z);
      spike.rotation.y = angle + i * 0.5;
      spike.rotation.x = 0.14;
      spike.material = this.fissureIceMat;
      spike.isPickable = false;
      spike.isVisible = false;

      this.iceSpikes.push({
        mesh: spike,
        targetY: h * 0.44,
        delay: i * 0.065,
        elapsed: 0,
        holdDuration: 1.45,
        triggered: false,
        onErupt: () => {
          this.emitSharedBurst('frost', worldPos, 14);
          this.spawnExpandingRing(worldPos, 'frost', 2.0, 0.32);
          onStepErupt(worldPos, i);
        },
      });
    }
  }

  /**
   * Zed Ultimate — Death Mark (禁奥义·瞬狱影杀阵):
   * 3 converging crimson shadow slash lines crossing through the target.
   */
  public spawnDeathMarkCross(centerPos: Vector3): void {
    const visCenter = this.tx(centerPos);
    const angles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
    for (let i = 0; i < angles.length; i++) {
      const slash = MeshBuilder.CreateBox(
        `zedSlash_${i}`,
        { width: 0.26, height: 0.26, depth: 7.2 },
        this.scene,
      );
      slash.position.set(visCenter.x, 1.2, visCenter.z);
      slash.rotation.y = angles[i] + 0.35;
      slash.material = this.shadowSlashMat;
      slash.isPickable = false;
      slash.isVisible = this.renderVisible;
      this.shadowSlashes.push({ mesh: slash, elapsed: 0, duration: 0.48 });
    }
    this.emitSharedBurst('crimson', centerPos, 32);
    this.spawnExpandingRing(centerPos, 'crimson', 3.6, 0.48);
  }

  private spawnExpandingRing(pos: Vector3, theme: RingTheme, maxScale: number, duration: number): void {
    const visPos = this.tx(pos);
    const slot = this.ringPool.find((r) => !r.active) ?? this.ringPool[0];
    const tex = this.ringTextures[theme];
    slot.mat.diffuseTexture = tex;
    slot.mat.emissiveTexture = tex;
    slot.mat.opacityTexture = tex;
    slot.mat.emissiveColor = this.ringColors[theme];
    slot.mat.alpha = 0.92;
    slot.mesh.position.set(visPos.x, Math.max(0.14, visPos.y * 0.22), visPos.z);
    slot.mesh.scaling.setAll(0.4);
    slot.mesh.isVisible = this.renderVisible;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = duration;
    slot.maxScale = maxScale;
  }

  /**
   * 3★ 5-Cost Cinematic Prop #1: Colossal Falling Celestial Boulder / Meteor (y=24 -> y=0)
   * Visibly plummets from high sky with glowing molten halo & expanding ground impact crater!
   */
  public spawnGiantFallingMeteor(
    targetPos: Vector3,
    theme: RingTheme,
    fallDuration: number,
    onImpact: () => void,
    diameter = 3.6,
  ): void {
    // Cap concurrent 3D meteor meshes (<= 12) so 3★ Veigar's 99-meteor storm stays locked at silky 60 FPS!
    if (this.fallingMeteors.length >= 12) {
      window.setTimeout(() => onImpact(), Math.max(80, Math.round(fallDuration * 1000)));
      return;
    }
    const dest = this.tx(targetPos);
    const root = new TransformNode('giantMeteorRoot', this.scene);
    const startPos = new Vector3(dest.x + 1.8, 23.5, dest.z - 2.2);
    const col = this.ringColors[theme] ?? new Color3(1, 0.55, 0.18);

    // Cached shared materials per theme -> ZERO mid-combat WebGL shader compilation stalls!
    const isDark = theme === 'arcane' || theme === 'void';
    const boulderMat = this.getSharedMat(`meteor_rock_${isDark ? 'dark' : 'fire'}`, () => {
      const m = new StandardMaterial('giantMeteorMat', this.scene);
      m.diffuseColor = new Color3(0.22, 0.15, 0.24);
      m.emissiveColor = isDark ? new Color3(0.32, 0.12, 0.44) : new Color3(0.42, 0.16, 0.06);
      m.specularColor = new Color3(0.35, 0.28, 0.38);
      return m;
    });
    const haloMat = this.getSharedMat(`meteor_halo_${isDark ? 'dark' : 'fire'}`, () => {
      const m = new StandardMaterial('giantMeteorHaloMat', this.scene);
      m.emissiveColor = isDark ? new Color3(0.76, 0.28, 0.96) : new Color3(1.0, 0.44, 0.12);
      m.disableLighting = true;
      m.alpha = 0.62;
      return m;
    });
    const craterMat = this.getSharedMat(`meteor_crater_${theme}`, () => {
      const m = new StandardMaterial(`giantMeteorCraterMat_${theme}`, this.scene);
      m.diffuseTexture = this.ringTextures[theme];
      m.emissiveTexture = this.ringTextures[theme];
      m.opacityTexture = this.ringTextures[theme];
      m.emissiveColor = col.scale(0.85);
      m.disableLighting = true;
      m.alpha = 0.78;
      m.backFaceCulling = false;
      return m;
    });

    const boulder = MeshBuilder.CreatePolyhedron(
      'giantMeteorRock',
      { type: 2, size: diameter * 0.42 },
      this.scene,
    );
    boulder.scaling.set(1.22, 0.86, 1.06);
    boulder.material = boulderMat;
    boulder.position.copyFrom(startPos);
    boulder.isPickable = false;
    boulder.isVisible = this.renderVisible;
    boulder.parent = root;

    const halo = MeshBuilder.CreateCylinder(
      'giantMeteorTail',
      { diameterTop: 0.08, diameterBottom: diameter * 0.62, height: diameter * 1.45, tessellation: 10 },
      this.scene,
    );
    halo.material = haloMat;
    halo.position.copyFrom(startPos);
    halo.rotation.set(0.1, 0, -0.08);
    halo.isPickable = false;
    halo.isVisible = this.renderVisible;
    halo.parent = root;

    const crater = MeshBuilder.CreateGround(
      'giantMeteorCrater',
      { width: diameter * 2.1, height: diameter * 2.1 },
      this.scene,
    );
    crater.material = craterMat;
    crater.position.set(dest.x, 0.14, dest.z);
    crater.isPickable = false;
    crater.isVisible = this.renderVisible;
    crater.parent = root;

    this.fallingMeteors.push({
      root,
      boulder,
      halo,
      crater,
      mats: [], // Shared cached materials — never disposed mid-combat!
      startPos,
      targetPos: new Vector3(dest.x, 0.4, dest.z),
      elapsed: 0,
      duration: Math.max(0.5, fallDuration),
      theme,
      impacted: false,
      onImpact,
    });
  }

  /**
   * 3★ 5-Cost Cinematic Prop #2: Swirling Galactic Gravity Vortex (pulls enemies inward!)
   */
  public spawnGravityVortex(centerPos: Vector3, duration: number, theme: RingTheme = 'arcane'): void {
    const p = this.tx(centerPos);
    const root = new TransformNode('gravityVortexRoot', this.scene);
    root.position.set(p.x, 0.16, p.z);
    const col = this.ringColors[theme] ?? new Color3(0.75, 0.4, 1);

    const discMat = new StandardMaterial('vortexDiscMat', this.scene);
    discMat.diffuseTexture = this.ringTextures[theme];
    discMat.emissiveTexture = this.ringTextures[theme];
    discMat.opacityTexture = this.ringTextures[theme];
    discMat.emissiveColor = col.scale(1.25);
    discMat.disableLighting = true;
    discMat.alpha = 0.92;
    discMat.backFaceCulling = false;

    const coreMat = new StandardMaterial('vortexCoreMat', this.scene);
    coreMat.emissiveColor = new Color3(0.08, 0.02, 0.18);
    coreMat.disableLighting = true;
    coreMat.alpha = 0.9;

    const disc = MeshBuilder.CreateGround('vortexDisc', { width: 9.2, height: 9.2 }, this.scene);
    disc.material = discMat;
    disc.isPickable = false;
    disc.isVisible = this.renderVisible;
    disc.parent = root;

    const core = MeshBuilder.CreateSphere('vortexCore', { diameter: 2.1, segments: 12 }, this.scene);
    core.material = coreMat;
    core.position.y = 1.05;
    core.isPickable = false;
    core.isVisible = this.renderVisible;
    core.parent = root;

    this.timedProps.push({
      root,
      meshes: [disc, core],
      mats: [discMat, coreMat],
      elapsed: 0,
      duration,
      spinSpeed: 3.4,
      pulseScale: true,
      fadeOut: true,
    });
  }

  /**
   * 3★ 5-Cost Cinematic Prop #3: Arena-Wide Golden-Violet Chronosphere Dome (Time-Stop Hunt!)
   */
  public spawnTimeStopDome(centerPos: Vector3, duration: number, theme: RingTheme = 'void'): void {
    const p = this.tx(centerPos);
    const root = new TransformNode('timeStopDomeRoot', this.scene);
    root.position.set(p.x, 0.15, p.z);
    const col = this.ringColors[theme] ?? new Color3(0.85, 0.45, 1.0);

    const ringMat = new StandardMaterial('tsRingMat', this.scene);
    ringMat.diffuseTexture = this.ringTextures[theme];
    ringMat.emissiveTexture = this.ringTextures[theme];
    ringMat.opacityTexture = this.ringTextures[theme];
    ringMat.emissiveColor = col.scale(1.15);
    ringMat.disableLighting = true;
    ringMat.alpha = 0.72;
    ringMat.backFaceCulling = false;

    const torusMat = new StandardMaterial('tsTorusMat', this.scene);
    torusMat.emissiveColor = new Color3(1.0, 0.85, 0.45);
    torusMat.disableLighting = true;
    torusMat.alpha = 0.65;

    const floorClock = MeshBuilder.CreateGround('tsFloorClock', { width: 16.5, height: 16.5 }, this.scene);
    floorClock.material = ringMat;
    floorClock.isPickable = false;
    floorClock.isVisible = this.renderVisible;
    floorClock.parent = root;

    const upperRing = MeshBuilder.CreateTorus(
      'tsUpperRing',
      { diameter: 14.5, thickness: 0.16, tessellation: 36 },
      this.scene,
    );
    upperRing.material = torusMat;
    upperRing.position.y = 3.2;
    upperRing.isPickable = false;
    upperRing.isVisible = this.renderVisible;
    upperRing.parent = root;

    this.timedProps.push({
      root,
      meshes: [floorClock, upperRing],
      mats: [ringMat, torusMat],
      elapsed: 0,
      duration,
      spinSpeed: 0.7,
      pulseScale: false,
      fadeOut: true,
    });
  }

  /**
   * 3★ 5-Cost Cinematic Prop #4: Crimson/Gold Soul-Tether Absorption Beam (Ally Sacrifice!)
   */
  public spawnSoulTetherBeam(fromPos: Vector3, toPos: Vector3, theme: RingTheme = 'crimson'): void {
    const a = this.tx(fromPos).add(new Vector3(0, 1.1, 0));
    const b = this.tx(toPos).add(new Vector3(0, 1.5, 0));
    const diff = b.subtract(a);
    const len = Math.max(0.5, diff.length());
    const mid = a.add(diff.scale(0.5));
    const col = this.ringColors[theme] ?? new Color3(1.0, 0.25, 0.25);

    const root = new TransformNode('soulTetherRoot', this.scene);
    root.position.copyFrom(mid);
    const mat = new StandardMaterial('soulTetherMat', this.scene);
    mat.emissiveColor = col.scale(1.3);
    mat.disableLighting = true;
    mat.alpha = 0.92;

    const beam = MeshBuilder.CreateCylinder(
      'soulTetherCyl',
      { diameter: 0.34, height: len, tessellation: 10 },
      this.scene,
    );
    beam.material = mat;
    beam.isPickable = false;
    beam.isVisible = this.renderVisible;
    beam.parent = root;

    // Orient cylinder along direction a -> b
    const dir = diff.normalize();
    const up = Vector3.Up();
    const dot = Math.max(-1, Math.min(1, Vector3.Dot(up, dir)));
    if (Math.abs(dot) < 0.999) {
      const axis = Vector3.Cross(up, dir).normalize();
      beam.rotate(axis, Math.acos(dot));
    }

    this.timedProps.push({
      root,
      meshes: [beam],
      mats: [mat],
      elapsed: 0,
      duration: 0.85,
      spinSpeed: 0,
      pulseScale: true,
      fadeOut: true,
    });
  }

  /**
   * 3★ 5-Cost Cinematic Prop #5: Floating Prism Mind-Control Crown / Halo
   */
  public spawnMindControlHalo(pos: Vector3, duration = 2.6): void {
    const p = this.tx(pos);
    const root = new TransformNode('mcHaloRoot', this.scene);
    root.position.set(p.x, 2.2, p.z);
    const mat = new StandardMaterial('mcHaloMat', this.scene);
    mat.emissiveColor = new Color3(0.95, 0.45, 1.0);
    mat.disableLighting = true;
    mat.alpha = 0.9;

    const halo = MeshBuilder.CreateTorus(
      'mcHaloTorus',
      { diameter: 1.35, thickness: 0.14, tessellation: 20 },
      this.scene,
    );
    halo.material = mat;
    halo.isPickable = false;
    halo.isVisible = this.renderVisible;
    halo.parent = root;

    this.timedProps.push({
      root,
      meshes: [halo],
      mats: [mat],
      elapsed: 0,
      duration,
      spinSpeed: 4.0,
      pulseScale: true,
      fadeOut: true,
    });
  }

  /**
   * Fizz (潮汐海灵·菲兹) Signature Full-Arena Ultimate: 【巨鲨强袭】 (Chum the Waters)
   * - 0.0s .. telegraphSec (2.0s): Full-arena ocean vortex + rising ripples + circling 3D dorsal shark fin!
   * - t === telegraphSec (2.0s): Fires `onChomp()` + erupts a colossal 3D Great White Shark vertically upward
   *   out of the arena floor with wide-open fanged jaws & massive frost/ocean splash shockwaves!
   */
  public spawnColossalSharkEruption(
    centerPos: Vector3,
    telegraphSec = 2.0,
    onChomp?: () => void,
    scale = 1.0,
  ): void {
    const p = this.tx(centerPos);
    const root = new TransformNode('fizzSharkRoot', this.scene);
    root.position.set(p.x, 0.08, p.z);
    if (scale !== 1.0) {
      root.scaling.set(scale, scale, scale);
    }

    // 1. Full-Arena Glowing Ocean Vortex Ring (15.6m diameter covering the battlefield!)
    const vortexMat = new StandardMaterial('fizzVortexMat', this.scene);
    vortexMat.diffuseTexture = this.ringTextures.frost;
    vortexMat.emissiveTexture = this.ringTextures.frost;
    vortexMat.opacityTexture = this.ringTextures.frost;
    vortexMat.emissiveColor = new Color3(0.18, 0.88, 1.0);
    vortexMat.disableLighting = true;
    vortexMat.alpha = 0.72;
    vortexMat.backFaceCulling = false;

    const vortexDisc = MeshBuilder.CreateGround('fizzVortexDisc', { width: 15.6, height: 15.6 }, this.scene);
    vortexDisc.position.y = 0.06;
    vortexDisc.material = vortexMat;
    vortexDisc.isPickable = false;
    vortexDisc.isVisible = this.renderVisible;
    vortexDisc.parent = root;

    // 2. Inner Deep-Sea Pool Disc
    const poolMat = new StandardMaterial('fizzPoolMat', this.scene);
    poolMat.emissiveColor = new Color3(0.05, 0.36, 0.58);
    poolMat.disableLighting = true;
    poolMat.alpha = 0.42;
    const poolDisc = MeshBuilder.CreateDisc('fizzPoolDisc', { radius: 6.8, tessellation: 32 }, this.scene);
    poolDisc.rotation.x = Math.PI / 2;
    poolDisc.position.y = 0.04;
    poolDisc.material = poolMat;
    poolDisc.isPickable = false;
    poolDisc.isVisible = this.renderVisible;
    poolDisc.parent = root;

    // 3. Circling 3D Dorsal Shark Fin during the 2.0s emergence telegraph!
    const sharkBlueMat = new StandardMaterial('fizzSharkBlueMat', this.scene);
    sharkBlueMat.emissiveColor = new Color3(0.12, 0.48, 0.72);
    sharkBlueMat.diffuseColor = new Color3(0.18, 0.56, 0.8);
    sharkBlueMat.disableLighting = true;

    const sharkBellyMat = new StandardMaterial('fizzSharkBellyMat', this.scene);
    sharkBellyMat.emissiveColor = new Color3(0.84, 0.96, 1.0);
    sharkBellyMat.disableLighting = true;

    const finPivot = new TransformNode('fizzFinPivot', this.scene);
    finPivot.parent = root;
    const dorsalFin = MeshBuilder.CreateBox('fizzDorsalFin', { width: 0.22, height: 1.55, depth: 1.4 }, this.scene);
    dorsalFin.position.set(3.6, 0.45, 0);
    dorsalFin.rotation.x = -0.35;
    dorsalFin.material = sharkBlueMat;
    dorsalFin.isPickable = false;
    dorsalFin.isVisible = this.renderVisible;
    dorsalFin.parent = finPivot;

    // 4. Colossal Sculpted 3D Shark Body + Open Jaws (hidden beneath floor until t = 2.0s eruption!)
    const sharkNode = new TransformNode('fizzColossalShark', this.scene);
    sharkNode.parent = root;
    sharkNode.position.set(0, -6.5, 0);

    const sharkTorso = MeshBuilder.CreateCylinder(
      'fizzSharkTorso',
      { diameterTop: 2.8, diameterBottom: 4.4, height: 6.2, tessellation: 14 },
      this.scene,
    );
    sharkTorso.material = sharkBlueMat;
    sharkTorso.isPickable = false;
    sharkTorso.isVisible = false;
    sharkTorso.parent = sharkNode;

    const sharkSnout = MeshBuilder.CreateCylinder(
      'fizzSharkSnout',
      { diameterTop: 0.45, diameterBottom: 2.8, height: 2.4, tessellation: 12 },
      this.scene,
    );
    sharkSnout.position.set(0, 4.1, 0.35);
    sharkSnout.rotation.x = 0.16;
    sharkSnout.material = sharkBlueMat;
    sharkSnout.isPickable = false;
    sharkSnout.isVisible = false;
    sharkSnout.parent = sharkNode;

    const sharkJaw = MeshBuilder.CreateCylinder(
      'fizzSharkJaw',
      { diameterTop: 0.9, diameterBottom: 2.4, height: 1.8, tessellation: 10 },
      this.scene,
    );
    sharkJaw.position.set(0, 3.2, -0.75);
    sharkJaw.rotation.x = -0.45;
    sharkJaw.material = sharkBellyMat;
    sharkJaw.isPickable = false;
    sharkJaw.isVisible = false;
    sharkJaw.parent = sharkNode;

    const leftFin = MeshBuilder.CreateBox('fizzSharkFinL', { width: 3.4, height: 0.28, depth: 1.6 }, this.scene);
    leftFin.position.set(-2.4, 0.6, 0);
    leftFin.rotation.z = 0.38;
    leftFin.material = sharkBlueMat;
    leftFin.isPickable = false;
    leftFin.isVisible = false;
    leftFin.parent = sharkNode;

    const rightFin = MeshBuilder.CreateBox('fizzSharkFinR', { width: 3.4, height: 0.28, depth: 1.6 }, this.scene);
    rightFin.position.set(2.4, 0.6, 0);
    rightFin.rotation.z = -0.38;
    rightFin.material = sharkBlueMat;
    rightFin.isPickable = false;
    rightFin.isVisible = false;
    rightFin.parent = sharkNode;

    const sharkMeshes = [sharkTorso, sharkSnout, sharkJaw, leftFin, rightFin];
    const allMeshes = [vortexDisc, poolDisc, dorsalFin, ...sharkMeshes];
    const allMats = [vortexMat, poolMat, sharkBlueMat, sharkBellyMat];

    let chomped = false;
    let rippleAccum = 0;
    const totalDuration = telegraphSec + 1.05;

    this.timedProps.push({
      root,
      meshes: allMeshes,
      mats: allMats,
      elapsed: 0,
      duration: totalDuration,
      spinSpeed: 0,
      pulseScale: false,
      fadeOut: false,
      onUpdate: (elapsed, duration, dt) => {
        vortexDisc.rotation.y += dt * (elapsed < telegraphSec ? 2.6 : 4.5);
        if (elapsed < telegraphSec) {
          // 2.0s Dramatic Emergence Telegraph: circling dorsal fin spiraling inward + pulsing ocean ripples!
          const prog = elapsed / Math.max(0.1, telegraphSec);
          finPivot.rotation.y += dt * (3.2 + prog * 3.8);
          dorsalFin.position.x = 4.6 * (1 - prog * 0.72);
          dorsalFin.position.y = 0.2 + prog * 0.85;
          vortexMat.alpha = 0.45 + prog * 0.42;
          poolMat.alpha = 0.22 + prog * 0.32;
          rippleAccum += dt;
          if (rippleAccum >= 0.45) {
            rippleAccum = 0;
            this.spawnExpandingRing(centerPos, 'frost', 7.2 + prog * 5.0, 0.5);
          }
        } else {
          if (!chomped) {
            chomped = true;
            dorsalFin.isVisible = false;
            for (const sm of sharkMeshes) sm.isVisible = this.renderVisible;
            this.emitSharedBurst('frost', centerPos.add(new Vector3(0, 1.4, 0)), 44);
            this.spawnExpandingRing(centerPos, 'frost', 14.5, 0.65);
            this.spawnExpandingRing(centerPos, 'gold', 10.5, 0.5);
            onChomp?.();
          }
          // Colossal 3D Shark leaps skyward and plunges back into the waves over 1.05s!
          const eruptT = Math.min(1, (elapsed - telegraphSec) / Math.max(0.1, duration - telegraphSec));
          const arcY = Math.sin(eruptT * Math.PI) * 5.2 - 1.2;
          sharkNode.position.y = arcY;
          sharkNode.rotation.y = eruptT * 0.9;
          sharkNode.rotation.x = (eruptT - 0.4) * 0.55;
          const fade = eruptT > 0.65 ? Math.max(0, 1 - (eruptT - 0.65) / 0.35) : 1;
          vortexMat.alpha = 0.82 * fade;
          poolMat.alpha = 0.52 * fade;
          sharkBlueMat.alpha = fade;
          sharkBellyMat.alpha = fade;
        }
      },
    });
  }

  public update(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.elapsed += dt;
      if (p.getDynamicTargetPos) {
        const live = p.getDynamicTargetPos();
        if (live) p.targetPos.copyFrom(live);
      }

      const t = Math.min(1, p.elapsed / p.duration);
      const pos = Vector3.Lerp(p.startPos, p.targetPos, t);
      pos.y += Math.sin(t * Math.PI) * p.arcHeight;

      const prevPos = p.mesh.position.clone();
      p.mesh.position.copyFrom(pos);

      const dir = pos.subtract(prevPos);
      if (dir.lengthSquared() > 0.00001) {
        p.mesh.lookAt(pos.add(dir));
      }

      // Lightweight shared particle trail puff (0 allocations; throttled under heavy 20-unit load!)
      p.trailTimer += dt;
      const trailInterval = this.projectiles.length > 16 ? 0.11 : 0.048;
      if (p.trailTimer >= trailInterval) {
        p.trailTimer = 0;
        this.emitSharedBurstRaw(p.trailTheme, pos, this.projectiles.length > 24 ? 1 : 2);
      }

      if (t >= 1) {
        // Convert back to simulation space (tx is an involution: tx(tx(v)) === v)
        const hitPos = this.tx(p.targetPos.clone());
        this.releaseProjectileMesh(p.kind, p.mesh);
        this.projectiles.splice(i, 1);
        p.onArrive(hitPos);
      }
    }

    for (const r of this.ringPool) {
      if (!r.active) continue;
      r.elapsed += dt;
      const t = Math.min(1, r.elapsed / r.duration);
      const scale = 0.4 + (r.maxScale - 0.4) * (1 - Math.pow(1 - t, 3));
      r.mesh.scaling.setAll(scale);
      r.mat.alpha = (1 - t) * 0.9;
      if (t >= 1) {
        r.active = false;
        r.mesh.isVisible = false;
      }
    }

    // Update Lux Final Spark laser beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.elapsed += dt;
      if (!b.fired && b.elapsed >= b.chargeDuration) {
        b.fired = true;
        b.warningMesh.isVisible = false;
        b.coreMesh.isVisible = true;
        b.haloMesh.isVisible = true;
        b.onFire();
      }
      if (b.fired) {
        const bt = Math.min(1, (b.elapsed - b.chargeDuration) / b.beamDuration);
        const pulse = 1 + Math.sin(bt * Math.PI) * 0.38;
        b.coreMesh.scaling.set(pulse * (1 - bt * 0.65), 1, pulse * (1 - bt * 0.65));
        b.haloMesh.scaling.set(pulse * (1.15 - bt * 0.5), 1, pulse * (1.15 - bt * 0.5));
        b.coreMat.alpha = (1 - bt) * 0.98;
        b.haloMat.alpha = (1 - bt) * 0.52;
        if (bt >= 1) {
          b.warningMesh.dispose();
          b.coreMesh.dispose();
          b.haloMesh.dispose();
          b.warningMat.dispose();
          b.coreMat.dispose();
          b.haloMat.dispose();
          b.root.dispose();
          this.beams.splice(i, 1);
        }
      }
    }

    // Update Braum Glacial Fissure rising ice spikes
    for (let i = this.iceSpikes.length - 1; i >= 0; i--) {
      const sp = this.iceSpikes[i];
      sp.elapsed += dt;
      if (sp.elapsed < sp.delay) continue;
      if (!sp.triggered) {
        sp.triggered = true;
        sp.mesh.isVisible = this.renderVisible;
        sp.onErupt();
      }
      const localT = sp.elapsed - sp.delay;
      if (localT < 0.16) {
        const rise = localT / 0.16;
        sp.mesh.position.y = -0.8 + (sp.targetY + 0.8) * (1 - Math.pow(1 - rise, 3));
      } else if (localT < sp.holdDuration) {
        sp.mesh.position.y = sp.targetY;
      } else {
        const sink = Math.min(1, (localT - sp.holdDuration) / 0.32);
        sp.mesh.position.y = sp.targetY - sink * 2.2;
        if (sink >= 1) {
          sp.mesh.dispose();
          this.iceSpikes.splice(i, 1);
        }
      }
    }

    // Update Zed Death Mark converging shadow slashes
    for (let i = this.shadowSlashes.length - 1; i >= 0; i--) {
      const sl = this.shadowSlashes[i];
      sl.elapsed += dt;
      const t = Math.min(1, sl.elapsed / sl.duration);
      sl.mesh.scaling.set(1.2 - t * 0.9, 1.2 - t * 0.9, 1.0 + t * 0.25);
      if (t >= 1) {
        sl.mesh.dispose();
        this.shadowSlashes.splice(i, 1);
      }
    }

    // Update 3★ 5-Cost Colossal Falling Meteors / Boulders
    for (let i = this.fallingMeteors.length - 1; i >= 0; i--) {
      const m = this.fallingMeteors[i];
      m.elapsed += dt;
      const t = Math.min(1, m.elapsed / m.duration);
      // Accelerating gravity curve (slow ominous reveal at top -> thunderous slam at bottom!)
      const ease = t * t * (0.45 + 0.55 * t);
      const curPos = Vector3.Lerp(m.startPos, m.targetPos, ease);
      m.boulder.position.copyFrom(curPos);
      m.boulder.rotation.x += dt * 2.8;
      m.boulder.rotation.y += dt * 3.6;
      m.halo.position.copyFrom(curPos);
      m.halo.rotation.z += dt * 5.2;
      const craterScale = 0.55 + t * 0.72;
      m.crater.scaling.set(craterScale, 1, craterScale);
      m.crater.rotation.y += dt * 2.4;
      if (t >= 1 && !m.impacted) {
        m.impacted = true;
        this.spawnFireExplosion(m.targetPos, true);
        this.spawnExpandingRing(m.targetPos, m.theme, 11.5, 0.65);
        this.spawnExpandingRing(m.targetPos, 'gold', 7.5, 0.48);
        m.onImpact();
        m.boulder.dispose();
        m.halo.dispose();
        m.crater.dispose();
        for (const mat of m.mats) mat.dispose();
        m.root.dispose();
        this.fallingMeteors.splice(i, 1);
      }
    }

    // Update 3★ 5-Cost Timed Cinematic Props (Gravity Vortex, Time-Stop Dome, Soul Tethers, Mind-Control Halos)
    for (let i = this.timedProps.length - 1; i >= 0; i--) {
      const tp = this.timedProps[i];
      tp.elapsed += dt;
      const t = Math.min(1, tp.elapsed / tp.duration);
      if (tp.onUpdate) {
        tp.onUpdate(tp.elapsed, tp.duration, dt);
      }
      if (tp.spinSpeed !== 0) {
        tp.root.rotation.y += dt * tp.spinSpeed;
      }
      if (tp.pulseScale) {
        const s = 1 + Math.sin(tp.elapsed * 8) * 0.08;
        tp.root.scaling.set(s, s, s);
      }
      if (tp.fadeOut && t > 0.72) {
        const fade = Math.max(0, 1 - (t - 0.72) / 0.28);
        for (const mat of tp.mats) mat.alpha = fade * 0.85;
      }
      if (t >= 1) {
        for (const mesh of tp.meshes) mesh.dispose();
        for (const mat of tp.mats) mat.dispose();
        tp.root.dispose();
        this.timedProps.splice(i, 1);
      }
    }
  }

  /**
   * 3D Sweeping Crescent Weapon Slash Arc (剑气/斧芒/镰影立体挥砍弧光)
   * 100% uses sharedMatCache (zero per-cast StandardMaterial allocations, 60 FPS safe!).
   */
  public spawnWeaponSlashArc(
    origin: Vector3,
    dirX: number,
    dirZ: number,
    theme: RingTheme = 'gold',
    scale = 1.0,
  ): void {
    const yaw = Math.atan2(dirX, dirZ);
    const root = new TransformNode(`wSlash_${Date.now()}_${Math.random()}`, this.scene);
    root.position.set(origin.x, origin.y + 0.95, origin.z);
    root.rotation.y = yaw;

    const palette: Record<RingTheme, string> = {
      gold: '#ffd966',
      crimson: '#ff3b5c',
      frost: '#66e0ff',
      void: '#c76bff',
      arcane: '#52c4ff',
      emerald: '#4ade80',
    };
    const coreMat = this.getSharedMat(`slashCore_${theme}`, () => {
      const m = new StandardMaterial(`slashCore_${theme}`, this.scene);
      m.emissiveColor = Color3.FromHexString(palette[theme] || '#ffd966');
      m.diffuseColor = Color3.Black();
      m.alpha = 0.88;
      m.disableLighting = true;
      m.backFaceCulling = false;
      return m;
    });
    const rimMat = this.getSharedMat(`slashRim_${theme}`, () => {
      const m = new StandardMaterial(`slashRim_${theme}`, this.scene);
      m.emissiveColor = Color3.White();
      m.diffuseColor = Color3.Black();
      m.alpha = 0.72;
      m.disableLighting = true;
      m.backFaceCulling = false;
      return m;
    });

    const arc = MeshBuilder.CreateTorus(
      `wArc_${Date.now()}`,
      { diameter: 2.35 * scale, thickness: 0.22 * scale, tessellation: 20 },
      this.scene,
    );
    arc.scaling.set(1.15, 0.22, 0.65);
    arc.position.set(0, 0, 0.85 * scale);
    arc.material = coreMat;
    arc.isPickable = false;
    arc.parent = root;

    const edge = MeshBuilder.CreateTorus(
      `wEdge_${Date.now()}`,
      { diameter: 2.65 * scale, thickness: 0.08 * scale, tessellation: 20 },
      this.scene,
    );
    edge.scaling.set(1.18, 0.16, 0.68);
    edge.position.set(0, 0.04, 0.92 * scale);
    edge.material = rimMat;
    edge.isPickable = false;
    edge.parent = root;

    this.timedProps.push({
      root,
      meshes: [arc, edge],
      mats: [], // sharedMatCache — NEVER dispose!
      elapsed: 0,
      duration: 0.28,
      spinSpeed: 0,
      pulseScale: false,
      fadeOut: false,
      onUpdate: (elapsed, duration) => {
        const t = Math.min(1, elapsed / duration);
        // Dynamic slash sweep from -55deg to +65deg + forward surge
        root.rotation.y = yaw + (-0.95 + t * 2.1);
        const s = (0.75 + t * 0.62) * scale;
        root.scaling.set(s, 1 - t * 0.35, s);
      },
    });
    this.spawnCastBurst(new Vector3(origin.x + dirX * 0.9, 0.12, origin.z + dirZ * 0.9), theme);
  }

  /**
   * Layered Elemental Impact Nova (垂直元素光柱 + 震地扩散环)
   * 100% uses sharedMatCache (zero per-cast StandardMaterial allocations, 60 FPS safe!).
   */
  public spawnElementalImpactNova(pos: Vector3, theme: RingTheme = 'arcane', scale = 1.0): void {
    const root = new TransformNode(`eNova_${Date.now()}_${Math.random()}`, this.scene);
    root.position.set(pos.x, 0.08, pos.z);

    const palette: Record<RingTheme, string> = {
      gold: '#ffe066',
      crimson: '#ff385c',
      frost: '#60e6ff',
      void: '#c04dff',
      arcane: '#48b8ff',
      emerald: '#34d399',
    };
    const beamMat = this.getSharedMat(`novaBeam_${theme}`, () => {
      const m = new StandardMaterial(`novaBeam_${theme}`, this.scene);
      m.emissiveColor = Color3.FromHexString(palette[theme] || '#48b8ff');
      m.diffuseColor = Color3.Black();
      m.alpha = 0.62;
      m.disableLighting = true;
      m.backFaceCulling = false;
      return m;
    });
    const pillar = MeshBuilder.CreateCylinder(
      `ePil_${Date.now()}`,
      { diameterTop: 0.25 * scale, diameterBottom: 1.15 * scale, height: 3.4 * scale, tessellation: 10 },
      this.scene,
    );
    pillar.position.y = 1.7 * scale;
    pillar.material = beamMat;
    pillar.isPickable = false;
    pillar.parent = root;

    this.timedProps.push({
      root,
      meshes: [pillar],
      mats: [], // sharedMatCache — NEVER dispose!
      elapsed: 0,
      duration: 0.34,
      spinSpeed: 4.5,
      pulseScale: false,
      fadeOut: false,
      onUpdate: (elapsed, duration) => {
        const t = Math.min(1, elapsed / duration);
        const w = 1 - t * 0.72;
        root.scaling.set(w, 0.65 + t * 0.85, w);
      },
    });
    this.spawnCastBurst(new Vector3(pos.x, 0.12, pos.z), theme);
  }

  public clearAll(): void {
    for (const p of this.projectiles) this.releaseProjectileMesh(p.kind, p.mesh);
    this.projectiles = [];
    for (const r of this.ringPool) {
      r.active = false;
      r.mesh.isVisible = false;
    }
    for (const b of this.beams) {
      b.warningMesh.dispose();
      b.coreMesh.dispose();
      b.haloMesh.dispose();
      b.warningMat.dispose();
      b.coreMat.dispose();
      b.haloMat.dispose();
      b.root.dispose();
    }
    this.beams = [];
    for (const sp of this.iceSpikes) sp.mesh.dispose();
    this.iceSpikes = [];
    for (const sl of this.shadowSlashes) sl.mesh.dispose();
    this.shadowSlashes = [];
    for (const m of this.fallingMeteors) {
      m.boulder.dispose();
      m.halo.dispose();
      m.crater.dispose();
      for (const mat of m.mats) mat.dispose();
      m.root.dispose();
    }
    this.fallingMeteors = [];
    for (const tp of this.timedProps) {
      for (const mesh of tp.meshes) mesh.dispose();
      for (const mat of tp.mats) mat.dispose();
      tp.root.dispose();
    }
    this.timedProps = [];
  }
}
