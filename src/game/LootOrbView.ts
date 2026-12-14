import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { createRuneRingTexture } from './proceduralTextures';
import {
  FairComponentBag,
  ITEM_DEFINITIONS,
  randomCombinedItem,
  randomEmblemItem,
  randomSpecialComponent,
  type ItemId,
} from '../shared/data/items';

export type OrbTier = 'white' | 'blue' | 'gold' | 'champion';

export interface ChampionOrbPayload {
  configId: string;
  name: string;
  cost: number;
  itemId?: ItemId | null;
}

export interface LootOrbReward {
  tier: OrbTier;
  gold: number;
  items: ItemId[];
  champion?: ChampionOrbPayload;
  /** 英雄复制器（金）掉落数量 — 中后期野怪 Boss 传奇法球小概率附带 */
  duplicator?: number;
  summary: string;
  originPos: Vector3;
}

export interface BlockedChampionOrbInfo {
  name: string;
  cost: number;
  pos: Vector3;
}

export interface BlockedItemOrbInfo {
  itemId?: ItemId;
  pos: Vector3;
}

interface ActiveOrb {
  id: number;
  tier: OrbTier;
  root: TransformNode;
  coreGroup: TransformNode;
  innerCrystal: Mesh;
  cageOuter: TransformNode;
  cageInner?: TransformNode;
  moteOrbit?: TransformNode;
  crownHalo?: Mesh;
  ring: Mesh;
  ringOuter?: Mesh;
  startPos: Vector3;
  landPos: Vector3;
  bounceElapsed: number;
  bounceDuration: number;
  age: number;
  pickedUp: boolean;
  championPayload?: ChampionOrbPayload;
  /** Pure-item overflow orb (grants 0 gold, 1 specific item — NEVER allows infinite gold farming!) */
  customItemId?: ItemId;
  /** Champion Duplicator carried by this orb (mid/late PvE boss legendary orbs only) */
  bonusDuplicator?: number;
  rejectCooldown: number;
  rejectBounceTimer: number;
}

interface ActiveFlyingCoin {
  mesh: Mesh;
  vel: Vector3;
  age: number;
  bounces: number;
  landed: boolean;
  magnetized: boolean;
  goldValue: number;
  coinIndex: number;
  onAbsorb: (goldDelta: number, coinIndex: number) => void;
}

/**
 * Physical 3D Glowing Loot Orbs dropped onto the arena floor:
 * - White Orb (普通白色法球): 3-5 Gold
 * - Blue Orb (稀有蓝色法球): 1 Random Base Component + 2 Gold
 * - Gold Orb (传奇金色法球): 1 Complete Combined Item (or 2 Components) + 4 Gold
 * - Champion Orb (英雄战利品法球): Carousel / Yordle / Duplicator overflow when Bench is full (9/9)!
 *   Cannot be picked up while Bench is full (bounces & prompts player); collects immediately once
 *   a bench slot frees up or if the champion triggers a 3-of-a-kind star merge!
 */
export class LootOrbManager {
  private scene: Scene;
  private orbs: ActiveOrb[] = [];
  private flyingCoins: ActiveFlyingCoin[] = [];
  private componentBag = new FairComponentBag();
  private nextId = 1;
  private visible = true;
  private mats: Record<
    OrbTier,
    {
      crystal: PBRMaterial;
      glass: PBRMaterial;
      metal: PBRMaterial;
      mote: StandardMaterial;
      ring: StandardMaterial;
      aura: StandardMaterial;
    }
  >;
  private coinMat: PBRMaterial;

  constructor(scene: Scene) {
    this.scene = scene;
    this.mats = {
      white: this.createTierMaterials('white', {
        crystalAlbedo: new Color3(0.92, 0.96, 1.0),
        crystalEmissive: new Color3(0.55, 0.68, 0.82),
        glassAlbedo: new Color3(0.84, 0.92, 1.0),
        glassEmissive: new Color3(0.10, 0.16, 0.24),
        metalAlbedo: new Color3(0.78, 0.84, 0.92),
        metalEmissive: new Color3(0.08, 0.12, 0.18),
        moteColor: new Color3(0.92, 0.97, 1.0),
        ringHex: '#d8ecff',
      }),
      blue: this.createTierMaterials('blue', {
        crystalAlbedo: new Color3(0.26, 0.82, 1.0),
        crystalEmissive: new Color3(0.16, 0.62, 0.95),
        glassAlbedo: new Color3(0.32, 0.82, 1.0),
        glassEmissive: new Color3(0.06, 0.26, 0.45),
        metalAlbedo: new Color3(0.82, 0.72, 0.42),
        metalEmissive: new Color3(0.14, 0.18, 0.26),
        moteColor: new Color3(0.42, 0.94, 1.0),
        ringHex: '#42d4ff',
      }),
      gold: this.createTierMaterials('gold', {
        crystalAlbedo: new Color3(1.0, 0.86, 0.28),
        crystalEmissive: new Color3(0.95, 0.68, 0.12),
        glassAlbedo: new Color3(1.0, 0.88, 0.46),
        glassEmissive: new Color3(0.32, 0.20, 0.03),
        metalAlbedo: new Color3(1.0, 0.82, 0.26),
        metalEmissive: new Color3(0.28, 0.18, 0.03),
        moteColor: new Color3(1.0, 0.92, 0.52),
        ringHex: '#ffda52',
      }),
      champion: this.createTierMaterials('champion', {
        crystalAlbedo: new Color3(0.92, 0.42, 1.0),
        crystalEmissive: new Color3(0.76, 0.24, 0.96),
        glassAlbedo: new Color3(0.84, 0.54, 1.0),
        glassEmissive: new Color3(0.26, 0.08, 0.38),
        metalAlbedo: new Color3(1.0, 0.84, 0.34),
        metalEmissive: new Color3(0.24, 0.14, 0.05),
        moteColor: new Color3(0.98, 0.66, 1.0),
        ringHex: '#e678ff',
      }),
    };

    this.coinMat = new PBRMaterial('flyingGoldCoinMat', scene);
    this.coinMat.albedoColor = new Color3(1.0, 0.84, 0.22);
    this.coinMat.emissiveColor = new Color3(0.55, 0.38, 0.04);
    this.coinMat.metallic = 0.92;
    this.coinMat.roughness = 0.18;
  }

  private createTierMaterials(
    tier: OrbTier,
    cfg: {
      crystalAlbedo: Color3;
      crystalEmissive: Color3;
      glassAlbedo: Color3;
      glassEmissive: Color3;
      metalAlbedo: Color3;
      metalEmissive: Color3;
      moteColor: Color3;
      ringHex: string;
    },
  ) {
    // Faceted jewel inner core (rich PBR crystal with internal radiance)
    const crystal = new PBRMaterial(`orbCrystalMat_${tier}`, this.scene);
    crystal.albedoColor = cfg.crystalAlbedo;
    crystal.emissiveColor = cfg.crystalEmissive;
    crystal.metallic = 0.35;
    crystal.roughness = 0.14;

    // Polished translucent glass shell (crisp specular reflections, never flat plastic!)
    const glass = new PBRMaterial(`orbGlassMat_${tier}`, this.scene);
    glass.albedoColor = cfg.glassAlbedo;
    glass.emissiveColor = cfg.glassEmissive;
    glass.metallic = 0.12;
    glass.roughness = 0.06;
    glass.alpha = tier === 'white' ? 0.36 : 0.38;
    glass.backFaceCulling = true;

    // Sculpted PBR metallic filigree / astrolabe rings
    const metal = new PBRMaterial(`orbMetalMat_${tier}`, this.scene);
    metal.albedoColor = cfg.metalAlbedo;
    metal.emissiveColor = cfg.metalEmissive;
    metal.metallic = 0.92;
    metal.roughness = 0.18;

    // Luminous orbiting energy motes
    const mote = new StandardMaterial(`orbMoteMat_${tier}`, this.scene);
    mote.emissiveColor = cfg.moteColor;
    mote.diffuseColor = cfg.moteColor;
    mote.disableLighting = true;

    // Ground rune sigil
    const ringTex = createRuneRingTexture(this.scene, cfg.ringHex);
    const ring = new StandardMaterial(`orbRingMat_${tier}`, this.scene);
    ring.diffuseTexture = ringTex;
    ring.emissiveTexture = ringTex;
    ring.opacityTexture = ringTex;
    ring.emissiveColor = cfg.moteColor;
    ring.disableLighting = true;
    ring.backFaceCulling = false;

    // Soft additive vertical light shimmer (replaces fake opaque plastic cylinders!)
    const aura = new StandardMaterial(`orbAuraMat_${tier}`, this.scene);
    aura.emissiveColor = cfg.moteColor;
    aura.disableLighting = true;
    aura.alpha = tier === 'gold' || tier === 'champion' ? 0.16 : tier === 'blue' ? 0.12 : 0.08;
    aura.backFaceCulling = false;

    return { crystal, glass, metal, mote, ring, aura };
  }

  public spawnOrb(
    tier: Exclude<OrbTier, 'champion'>,
    dropOrigin: Vector3,
    bonusDuplicator?: number,
  ): void {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.6 + Math.random() * 2.4;
    const landX = Math.max(-7.2, Math.min(7.2, dropOrigin.x + Math.cos(angle) * radius));
    const landZ = Math.max(-5.8, Math.min(5.2, dropOrigin.z + Math.sin(angle) * radius));
    this.createOrbInternal(tier, dropOrigin, new Vector3(landX, 0.08, landZ), undefined, undefined, bonusDuplicator);
  }

  /**
   * Spawns a collectible 3D Champion Loot Orb (used when Carousel / Yordle / Duplicator
   * returns a hero while the player's 9-slot bench is completely full!).
   */
  public spawnChampionOrb(payload: ChampionOrbPayload, dropOrigin: Vector3): void {
    const angle = (Math.random() - 0.5) * 1.4;
    const radius = 2.0 + Math.random() * 1.3;
    const landX = Math.max(-6.8, Math.min(6.8, dropOrigin.x + Math.cos(angle) * radius + 1.8));
    const landZ = Math.max(-5.6, Math.min(4.8, dropOrigin.z + Math.sin(angle) * radius + 1.2));
    this.createOrbInternal('champion', dropOrigin, new Vector3(landX, 0.08, landZ), payload);
  }

  /**
   * Spawns a pure-item overflow orb (grants 0 Gold + the exact overflow item).
   * Cannot be picked up while item bench is 10/10 full, completely eliminating infinite gold/orb loops!
   */
  public spawnPureItemOrb(itemId: ItemId, dropOrigin: Vector3): void {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.9 + Math.random() * 1.6;
    const landX = Math.max(-6.8, Math.min(6.8, dropOrigin.x + Math.cos(angle) * radius));
    const landZ = Math.max(-5.6, Math.min(4.8, dropOrigin.z + Math.sin(angle) * radius));
    this.createOrbInternal('blue', dropOrigin, new Vector3(landX, 0.08, landZ), undefined, itemId);
  }

  private createOrbInternal(
    tier: OrbTier,
    dropOrigin: Vector3,
    landPos: Vector3,
    championPayload?: ChampionOrbPayload,
    customItemId?: ItemId,
    bonusDuplicator?: number,
  ): void {
    const oid = this.nextId++;
    const root = new TransformNode(`lootOrb_${oid}`, this.scene);
    root.position.copyFrom(dropOrigin);
    root.setEnabled(this.visible);

    const m = this.mats[tier];
    const shellDiameter = tier === 'champion' ? 0.90 : tier === 'gold' ? 0.84 : tier === 'blue' ? 0.72 : 0.62;
    const crystalSize = tier === 'champion' ? 0.25 : tier === 'gold' ? 0.23 : tier === 'blue' ? 0.19 : 0.16;

    // Floating crystalline orb assembly (bobs smoothly as a cohesive unit!)
    const coreGroup = new TransformNode(`orbCoreGroup_${oid}`, this.scene);
    coreGroup.position.y = 0.78;
    coreGroup.parent = root;

    // 1. Inner Faceted Radiant Star-Crystal (rotates gracefully inside the glass shell)
    const innerCrystal = MeshBuilder.CreatePolyhedron(
      `orbCrystal_${oid}`,
      { type: tier === 'gold' || tier === 'champion' ? 2 : 1, size: crystalSize },
      this.scene,
    );
    innerCrystal.material = m.crystal;
    innerCrystal.parent = coreGroup;
    innerCrystal.isPickable = false;

    // 2. Translucent Polished Crystal Glass Sphere (gives depth & crisp specular reflections!)
    const glassShell = MeshBuilder.CreateSphere(
      `orbGlass_${oid}`,
      { diameter: shellDiameter, segments: 18 },
      this.scene,
    );
    glassShell.material = m.glass;
    glassShell.parent = coreGroup;
    glassShell.isPickable = false;

    // 3. Sculpted PBR Metallic Astrolabe / Filigree Gyro Rings (distinct tier hierarchy!)
    const cageOuter = new TransformNode(`orbCageO_${oid}`, this.scene);
    cageOuter.parent = coreGroup;

    const eqRing = MeshBuilder.CreateTorus(
      `orbEqRing_${oid}`,
      { diameter: shellDiameter + 0.18, thickness: tier === 'white' ? 0.036 : 0.048, tessellation: 26 },
      this.scene,
    );
    eqRing.rotation.x = Math.PI * 0.22;
    eqRing.material = m.metal;
    eqRing.parent = cageOuter;
    eqRing.isPickable = false;

    // Small sculpted jewel studs on the equatorial ring
    const studCount = tier === 'gold' || tier === 'champion' ? 4 : tier === 'blue' ? 2 : 0;
    for (let s = 0; s < studCount; s++) {
      const a = (Math.PI * 2 * s) / studCount;
      const stud = MeshBuilder.CreatePolyhedron(`orbStud_${oid}_${s}`, { type: 1, size: 0.05 }, this.scene);
      const r = (shellDiameter + 0.18) * 0.5;
      stud.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      stud.material = m.mote;
      stud.parent = eqRing;
      stud.isPickable = false;
    }

    let cageInner: TransformNode | undefined;
    if (tier === 'blue' || tier === 'gold' || tier === 'champion') {
      // Second counter-rotating gyroscopic meridian ring for Rare / Legendary / Champion orbs!
      cageInner = new TransformNode(`orbCageI_${oid}`, this.scene);
      cageInner.parent = coreGroup;
      const merRing = MeshBuilder.CreateTorus(
        `orbMerRing_${oid}`,
        { diameter: shellDiameter + 0.30, thickness: 0.04, tessellation: 26 },
        this.scene,
      );
      merRing.rotation.z = Math.PI * 0.34;
      merRing.rotation.x = -Math.PI * 0.18;
      merRing.material = tier === 'blue' ? m.crystal : m.metal;
      merRing.parent = cageInner;
      merRing.isPickable = false;

      if (tier === 'gold' || tier === 'champion') {
        // Third filigree orbital arc for unmistakable Legendary / Champion prestige!
        const thirdRing = MeshBuilder.CreateTorus(
          `orbThirdRing_${oid}`,
          { diameter: shellDiameter + 0.42, thickness: 0.028, tessellation: 26 },
          this.scene,
        );
        thirdRing.rotation.x = Math.PI * 0.48;
        thirdRing.rotation.y = Math.PI * 0.25;
        thirdRing.material = m.mote;
        thirdRing.parent = cageInner;
        thirdRing.isPickable = false;
      }
    }

    // 4. Orbiting Crystal Energy Motes (2 for white, 3 for blue, 4 for gold/champion)
    const moteOrbit = new TransformNode(`orbMotes_${oid}`, this.scene);
    moteOrbit.parent = coreGroup;
    const moteCount = tier === 'gold' || tier === 'champion' ? 4 : tier === 'blue' ? 3 : 2;
    const moteRadius = shellDiameter * 0.72 + 0.16;
    for (let k = 0; k < moteCount; k++) {
      const a = (Math.PI * 2 * k) / moteCount;
      const mote = MeshBuilder.CreatePolyhedron(
        `orbMote_${oid}_${k}`,
        { type: 1, size: tier === 'white' ? 0.042 : 0.056 },
        this.scene,
      );
      mote.position.set(Math.cos(a) * moteRadius, Math.sin(a * 2) * 0.18, Math.sin(a) * moteRadius);
      mote.material = m.mote;
      mote.parent = moteOrbit;
      mote.isPickable = false;
    }

    // 5. Floating Crown Halo above Legendary Gold & Champion Orbs
    let crownHalo: Mesh | undefined;
    if (tier === 'gold' || tier === 'champion') {
      crownHalo = MeshBuilder.CreateTorus(
        `orbCrown_${oid}`,
        { diameter: shellDiameter * 0.68, thickness: 0.042, tessellation: 22 },
        this.scene,
      );
      crownHalo.position.y = shellDiameter * 0.66 + 0.18;
      crownHalo.material = this.mats.gold.metal;
      crownHalo.parent = coreGroup;
      crownHalo.isPickable = false;
    }

    // 6. Delicate Tapered Light-Wisp Spire (crisp subtle vertical sparkle, NOT a solid cylinder!)
    const spireHeight = tier === 'champion' ? 2.1 : tier === 'gold' ? 1.9 : tier === 'blue' ? 1.4 : 0.95;
    const spire = MeshBuilder.CreateCylinder(
      `orbSpire_${oid}`,
      { diameterTop: 0.02, diameterBottom: shellDiameter * 0.62, height: spireHeight, tessellation: 8 },
      this.scene,
    );
    spire.position.y = spireHeight * 0.5 + 0.08;
    spire.material = m.aura;
    spire.parent = root;
    spire.isPickable = false;

    // 7. Ground Halo Rings hidden per clean board aesthetic (no persistent ground rings beneath loot orbs)
    const ringSize = tier === 'champion' ? 1.85 : tier === 'gold' ? 1.78 : tier === 'blue' ? 1.56 : 1.36;
    const ring = MeshBuilder.CreateGround(`orbRing_${oid}`, { width: ringSize, height: ringSize }, this.scene);
    ring.position.y = 0.09;
    ring.material = m.ring;
    ring.parent = root;
    ring.isPickable = false;
    ring.isVisible = false;

    const ringOuter: Mesh | undefined = undefined;

    this.orbs.push({
      id: oid,
      tier,
      root,
      coreGroup,
      innerCrystal,
      cageOuter,
      cageInner,
      moteOrbit,
      crownHalo,
      ring,
      ringOuter,
      startPos: dropOrigin.clone(),
      landPos,
      bounceElapsed: 0,
      bounceDuration: 0.62,
      age: 0,
      pickedUp: false,
      championPayload,
      customItemId,
      bonusDuplicator,
      rejectCooldown: 0,
      rejectBounceTimer: 0,
    });
  }

  public spawnCoinBurst(
    origin: Vector3,
    totalGold: number,
    onAbsorb: (goldDelta: number, coinIndex: number) => void,
  ): void {
    if (totalGold <= 0) return;
    const coinCount = Math.min(8, totalGold);
    const baseVal = Math.floor(totalGold / coinCount);
    let remainder = totalGold - baseVal * coinCount;

    for (let i = 0; i < coinCount; i++) {
      const value = baseVal + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;

      const coin = MeshBuilder.CreateCylinder(
        `flyingCoin_${this.nextId++}`,
        { diameter: 0.48, height: 0.11, tessellation: 16 },
        this.scene,
      );
      coin.material = this.coinMat;
      coin.isPickable = false;
      coin.position.set(
        Math.max(-6.6, Math.min(6.6, origin.x)),
        Math.max(0.55, origin.y + 0.55),
        Math.max(-6.6, Math.min(6.2, origin.z)),
      );
      coin.rotation.x = Math.PI * 0.5;
      coin.rotation.z = Math.random() * Math.PI;
      coin.isVisible = this.visible;

      const angle = (Math.PI * 2 * i) / coinCount + (Math.random() - 0.5) * 0.45;
      // Tight burst radius right around the orb/hero so coins never scatter far across the board!
      const radialSpeed = 0.72 + Math.random() * 0.68;
      const upSpeed = 4.2 + Math.random() * 1.4;

      this.flyingCoins.push({
        mesh: coin,
        vel: new Vector3(Math.cos(angle) * radialSpeed, upSpeed, Math.sin(angle) * radialSpeed),
        age: 0,
        bounces: 0,
        landed: false,
        magnetized: false,
        goldValue: value,
        coinIndex: i,
        onAbsorb,
      });
    }
  }

  public updateFlyingCoins(dt: number, collectorPos: Vector3): void {
    if (this.flyingCoins.length === 0) return;
    const targetX = collectorPos.x;
    const targetY = collectorPos.y + 0.92;
    const targetZ = collectorPos.z;

    for (let i = this.flyingCoins.length - 1; i >= 0; i--) {
      const c = this.flyingCoins[i];
      c.age += dt;
      c.mesh.rotation.y += dt * (c.landed ? 4.2 : 12.5);

      if (!c.landed) {
        c.vel.y -= 17.5 * dt;
        c.mesh.position.x = Math.max(-6.9, Math.min(6.9, c.mesh.position.x + c.vel.x * dt));
        c.mesh.position.z = Math.max(-6.9, Math.min(6.4, c.mesh.position.z + c.vel.z * dt));
        c.mesh.position.y += c.vel.y * dt;
        if (c.mesh.position.y <= 0.28) {
          c.mesh.position.y = 0.28;
          if (c.bounces < 1) {
            c.bounces++;
            c.vel.y = 2.6;
            c.vel.x *= 0.45;
            c.vel.z *= 0.45;
          } else {
            c.landed = true;
            c.vel.set(0, 0, 0);
          }
        }
        continue;
      }

      const dx = targetX - c.mesh.position.x;
      const dz = targetZ - c.mesh.position.z;
      const horizDist = Math.hypot(dx, dz);

      // Stay physically on the arena floor until Little Legend walks close enough to pick it up!
      if (!c.magnetized) {
        c.mesh.position.y = 0.30 + Math.sin(c.age * 4.2 + c.coinIndex) * 0.06;
        if (horizDist <= 2.15) {
          c.magnetized = true;
        }
        continue;
      }

      const dy = targetY - c.mesh.position.y;
      const dist = Math.hypot(dx, dy, dz);
      if (dist <= 0.62) {
        c.mesh.dispose();
        this.flyingCoins.splice(i, 1);
        c.onAbsorb(c.goldValue, c.coinIndex);
        continue;
      }
      const speed = 22.0;
      const step = Math.min(dist, speed * dt);
      c.mesh.position.x += (dx / dist) * step;
      c.mesh.position.y += (dy / dist) * step;
      c.mesh.position.z += (dz / dist) * step;
      const shrink = dist < 1.3 ? 0.55 + (dist / 1.3) * 0.45 : 1.05;
      c.mesh.scaling.setAll(shrink);
    }
  }

  /** Dynamically magnetizes all uncollected ground coins so they visibly zip into the Little Legend on entering Prep! */
  public magnetizeAllGroundCoins(): void {
    for (const c of this.flyingCoins) {
      c.landed = true;
      c.magnetized = true;
    }
  }

  public flushPendingCoins(): void {
    const pending = this.flyingCoins.splice(0, this.flyingCoins.length);
    for (const c of pending) {
      c.mesh.dispose();
      c.onAbsorb(c.goldValue, c.coinIndex);
    }
  }

  public getOrbCount(): number {
    // Only count real uncollected ground loot orbs (NEVER count airborne gold coins as orbs!)
    return this.orbs.filter((o) => !o.pickedUp).length;
  }

  public getChampionOrbCount(): number {
    return this.orbs.filter((o) => o.tier === 'champion' && !o.pickedUp).length;
  }

  public getNearestOrbPosition(
    from: Vector3,
    canPickupChampion?: (configId: string) => boolean,
    canPickupItem?: () => boolean,
  ): Vector3 | null {
    let best: Vector3 | null = null;
    let bestDist = Infinity;
    for (const o of this.orbs) {
      if (o.pickedUp) continue;
      if (o.championPayload && canPickupChampion && !canPickupChampion(o.championPayload.configId)) {
        continue;
      }
      const grantsItem = o.customItemId !== undefined || o.tier === 'blue' || o.tier === 'gold';
      if (grantsItem && canPickupItem && !canPickupItem()) {
        continue;
      }
      const d = Vector3.Distance(from, o.root.position);
      if (d < bestDist) {
        bestDist = d;
        best = o.root.position.clone();
      }
    }
    for (const c of this.flyingCoins) {
      if (!c.landed || c.magnetized) continue;
      const d = Vector3.Distance(from, c.mesh.position);
      if (d < bestDist) {
        bestDist = d;
        best = c.mesh.position.clone();
      }
    }
    return best;
  }

  /**
   * Updates bouncing/floating animations and collects any orb touched by the Little Legend.
   * - Champion Loot Orbs check `canPickupChampion(configId)` first.
   * - Item-bearing Orbs (`blue`, `gold`, or pure-item overflow) check `canPickupItem()` first:
   *   if the 10-slot item bench is full, the orb stays safely on the ground and bounces (ZERO infinite gold loop!).
   */
  public updateAndCollect(
    dt: number,
    collectorPos: Vector3,
    pickupRadius = 2.15,
    canPickupChampion?: (configId: string) => boolean,
    canPickupItem?: () => boolean,
  ): {
    collected: LootOrbReward[];
    blockedChampions: BlockedChampionOrbInfo[];
    blockedItems: BlockedItemOrbInfo[];
  } {
    const collected: LootOrbReward[] = [];
    const blockedChampions: BlockedChampionOrbInfo[] = [];
    const blockedItems: BlockedItemOrbInfo[] = [];

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.age += dt;
      if (o.rejectCooldown > 0) o.rejectCooldown = Math.max(0, o.rejectCooldown - dt);
      if (o.rejectBounceTimer > 0) o.rejectBounceTimer = Math.max(0, o.rejectBounceTimer - dt);

      if (o.bounceElapsed < o.bounceDuration) {
        o.bounceElapsed += dt;
        const t = Math.min(1, o.bounceElapsed / o.bounceDuration);
        const pos = Vector3.Lerp(o.startPos, o.landPos, t);
        pos.y = 0.08 + Math.sin(t * Math.PI) * 2.8;
        o.root.position.copyFrom(pos);
      } else {
        const rejectLift =
          o.rejectBounceTimer > 0 ? Math.sin((o.rejectBounceTimer / 0.36) * Math.PI) * 0.85 : 0;
        const pulse = 1 + Math.sin(o.age * 3.8) * 0.05;
        o.coreGroup.position.y = 0.78 + Math.sin(o.age * 3.6) * 0.14 + rejectLift;
        o.innerCrystal.rotation.y += dt * 2.2;
        o.innerCrystal.rotation.x += dt * 1.1;
        o.innerCrystal.scaling.setAll(pulse);
        o.cageOuter.rotation.y += dt * (o.tier === 'white' ? 1.1 : 1.75);
        if (o.cageInner) {
          o.cageInner.rotation.y -= dt * 1.4;
          o.cageInner.rotation.z += dt * 0.85;
        }
        if (o.moteOrbit) {
          o.moteOrbit.rotation.y += dt * 2.5;
        }
        if (o.crownHalo) {
          o.crownHalo.rotation.y -= dt * 1.8;
          o.crownHalo.position.y = (o.tier === 'champion' ? 0.78 : 0.74) + Math.sin(o.age * 4.5) * 0.05;
        }
        o.ring.rotation.y += dt * (o.tier === 'champion' || o.tier === 'gold' ? 1.9 : 1.35);
        if (o.ringOuter) {
          o.ringOuter.rotation.y -= dt * 1.1;
          const ringPulse = 1 + Math.sin(o.age * 3.0) * 0.06;
          o.ringOuter.scaling.set(ringPulse, 1, ringPulse);
        }

        const dx = collectorPos.x - o.root.position.x;
        const dz = collectorPos.z - o.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= pickupRadius) {
          if (o.championPayload && canPickupChampion && !canPickupChampion(o.championPayload.configId)) {
            if (o.rejectCooldown <= 0) {
              o.rejectCooldown = 2.4;
              o.rejectBounceTimer = 0.36;
              blockedChampions.push({
                name: o.championPayload.name,
                cost: o.championPayload.cost,
                pos: o.root.position.clone(),
              });
            }
            continue;
          }

          const grantsItem = o.customItemId !== undefined || o.tier === 'blue' || o.tier === 'gold';
          if (grantsItem && canPickupItem && !canPickupItem()) {
            if (o.rejectCooldown <= 0) {
              o.rejectCooldown = 2.6;
              o.rejectBounceTimer = 0.36;
              blockedItems.push({
                itemId: o.customItemId,
                pos: o.root.position.clone(),
              });
            }
            continue;
          }

          const originPos = o.root.position.clone();
          o.pickedUp = true;
          o.root.dispose();
          this.orbs.splice(i, 1);
          collected.push(this.buildRewardForOrb(o, originPos));
        }
      }
    }
    return { collected, blockedChampions, blockedItems };
  }

  /**
   * Collects remaining orbs safely when explicitly forced (keeping blocked Champion/Item orbs on the ground!).
   */
  public collectAllRemaining(
    canPickupChampion?: (configId: string) => boolean,
    keepBlockedChampionOrbs = true,
    canPickupItem?: () => boolean,
  ): LootOrbReward[] {
    const rewards: LootOrbReward[] = [];
    const remaining: ActiveOrb[] = [];

    for (const o of this.orbs) {
      if (o.championPayload && canPickupChampion && !canPickupChampion(o.championPayload.configId)) {
        if (keepBlockedChampionOrbs) {
          remaining.push(o);
          continue;
        }
        // Authentic TFT auto-sell fallback when forced: grant champion gold value + preserve held item!
        const originPos = o.root.position.clone();
        o.root.dispose();
        const items: ItemId[] = o.championPayload.itemId ? [o.championPayload.itemId] : [];
        rewards.push({
          tier: 'gold',
          gold: Math.max(1, o.championPayload.cost),
          items,
          summary: `💰 备战席已满，【${o.championPayload.name}】英雄法球自动折算为 +${o.championPayload.cost} 金币${items.length > 0 ? '并保留装备' : ''}！`,
          originPos,
        });
        continue;
      }

      const grantsItem = o.customItemId !== undefined || o.tier === 'blue' || o.tier === 'gold';
      if (grantsItem && canPickupItem && !canPickupItem()) {
        remaining.push(o);
        continue;
      }

      const originPos = o.root.position.clone();
      o.pickedUp = true;
      o.root.dispose();
      rewards.push(this.buildRewardForOrb(o, originPos));
    }

    this.orbs = remaining;
    return rewards;
  }

  private buildRewardForOrb(o: ActiveOrb, originPos: Vector3): LootOrbReward {
    if (o.customItemId) {
      const def = ITEM_DEFINITIONS[o.customItemId];
      return {
        tier: 'blue',
        gold: 0,
        items: [o.customItemId],
        summary: `🔵 装备法球拾取：【${def?.shortName ?? o.customItemId}】！`,
        originPos,
      };
    }
    if (o.tier === 'champion' && o.championPayload) {
      const itemName = o.championPayload.itemId
        ? ITEM_DEFINITIONS[o.championPayload.itemId]?.shortName ?? o.championPayload.itemId
        : '';
      return {
        tier: 'champion',
        gold: 0,
        items: [],
        champion: { ...o.championPayload },
        summary: `🟣 英雄法球开出 1★ ${o.championPayload.name}${itemName ? `（携带【${itemName}】）` : ''}！`,
        originPos,
      };
    }
    const base = this.rollReward(o.tier === 'champion' ? 'gold' : o.tier, originPos);
    if (o.bonusDuplicator && o.bonusDuplicator > 0) {
      return {
        ...base,
        duplicator: o.bonusDuplicator,
        summary: `${base.summary} 🟡✨ 法球内还藏有【英雄复制器 ×${o.bonusDuplicator}】！`,
      };
    }
    return base;
  }

  private rollReward(tier: Exclude<OrbTier, 'champion'>, originPos: Vector3): LootOrbReward {
    if (tier === 'white') {
      const gold = 3 + Math.floor(Math.random() * 3);
      return { tier, gold, items: [], summary: `⚪ 白色法球开出 +${gold} 金币！`, originPos };
    }
    if (tier === 'blue') {
      // Rare 3% chance for Blue Orb to drop Golden Spatula / Frying Pan (prevents emblem inflation!)
      if (Math.random() < 0.03) {
        const sp = randomSpecialComponent();
        const def = ITEM_DEFINITIONS[sp];
        return {
          tier,
          gold: 2,
          items: [sp],
          summary: `🔵✨ 蓝色法球惊喜爆出【${def.icon}${def.name}】+ 2 金币！（可合成转职纹章或+1人口冠冕）`,
          originPos,
        };
      }
      const comp = this.componentBag.draw();
      return { tier, gold: 2, items: [comp], summary: `🔵 蓝色法球开出散件装备 + 2 金币！`, originPos };
    }
    // Balanced PvE Gold Orb:
    // 5% Golden Spatula / Frying Pan + 1 Base Component + 4G, 1.5% Direct Emblem + 4G, 62% Complete Item + 4G, 31.5% 2 Components + 5G!
    const roll = Math.random();
    if (roll < 0.05) {
      const sp = randomSpecialComponent();
      const c1 = this.componentBag.draw();
      const def = ITEM_DEFINITIONS[sp];
      return {
        tier,
        gold: 4,
        items: [sp, c1],
        summary: `🟡✨ 金色传奇法球爆出【${def.icon}${def.name}】+ 散件 + 4 金币！`,
        originPos,
      };
    }
    if (roll < 0.065) {
      const emb = randomEmblemItem();
      const def = ITEM_DEFINITIONS[emb];
      return {
        tier,
        gold: 4,
        items: [emb],
        summary: `🟡📖 金色传奇法球开出【${def.icon}${def.name}】+ 4 金币！`,
        originPos,
      };
    }
    if (roll < 0.685) {
      const full = randomCombinedItem();
      return { tier, gold: 4, items: [full], summary: `🟡 金色传奇法球开出【完整大件】+ 4 金币！`, originPos };
    }
    const c1 = this.componentBag.draw();
    const c2 = this.componentBag.draw();
    return { tier, gold: 5, items: [c1, c2], summary: `🟡 金色传奇法球开出【双散件】+ 5 金币！`, originPos };
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    for (const o of this.orbs) {
      o.root.setEnabled(visible && !o.pickedUp);
    }
    for (const c of this.flyingCoins) {
      c.mesh.isVisible = visible;
    }
  }

  public exportOrbSnapshots(): Array<{ tier: OrbTier; x: number; z: number }> {
    const out: Array<{ tier: OrbTier; x: number; z: number }> = [];
    for (const o of this.orbs) {
      if (o.pickedUp) continue;
      out.push({
        tier: o.tier,
        x: Number(o.landPos.x.toFixed(2)),
        z: Number(o.landPos.z.toFixed(2)),
      });
    }
    return out;
  }

  private lastMirroredSig = '';

  public syncMirroredOrbs(orbs: Array<{ tier: OrbTier; x: number; z: number }>): void {
    const sig = orbs.map((o) => `${o.tier}:${o.x.toFixed(1)},${o.z.toFixed(1)}`).join('|');
    if (sig === this.lastMirroredSig) {
      this.setVisible(orbs.length > 0);
      return;
    }
    this.lastMirroredSig = sig;
    this.clearAll();
    for (const item of orbs.slice(0, 12)) {
      const tier: OrbTier =
        item.tier === 'gold' || item.tier === 'blue' || item.tier === 'champion' ? item.tier : 'white';
      const pos = new Vector3(
        Math.max(-6.8, Math.min(6.8, item.x)),
        0.55,
        Math.max(-6.5, Math.min(6.5, item.z)),
      );
      if (tier === 'champion') {
        this.spawnChampionOrb(
          { configId: 'poppy', name: '英雄法球', cost: 2 },
          pos,
        );
      } else {
        this.spawnOrb(tier, pos);
      }
      // Place mirrored orb immediately at its landed position (no jump arc replay on every poll!)
      const last = this.orbs[this.orbs.length - 1];
      if (last) {
        last.landPos.set(pos.x, 0.55, pos.z);
        last.root.position.set(pos.x, 0.55, pos.z);
        last.bounceElapsed = last.bounceDuration;
      }
    }
    this.setVisible(orbs.length > 0);
  }

  public updateVisualsOnly(dt: number): void {
    if (!this.visible || this.orbs.length === 0) return;
    for (const o of this.orbs) {
      if (o.pickedUp) continue;
      o.age += dt;
      o.root.position.set(o.landPos.x, 0.55 + Math.sin(o.age * 3.1 + o.id) * 0.12, o.landPos.z);
      o.innerCrystal.rotation.y += dt * 1.4;
      o.cageOuter.rotation.y -= dt * 0.9;
      if (o.cageInner) o.cageInner.rotation.x += dt * 1.1;
      if (o.moteOrbit) o.moteOrbit.rotation.y += dt * 2.2;
      if (o.ring) o.ring.rotation.y += dt * 0.65;
    }
  }

  public clearAll(): void {
    this.lastMirroredSig = '';
    for (const o of this.orbs) o.root.dispose();
    this.orbs = [];
    for (const c of this.flyingCoins) c.mesh.dispose();
    this.flyingCoins = [];
  }
}
