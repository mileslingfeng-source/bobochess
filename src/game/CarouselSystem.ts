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
import { loadCharacterView, type LoadedCharacterView } from './CharacterView';
import { LittleLegendView } from './LittleLegendView';
import { createRuneRingTexture } from './proceduralTextures';
import { ITEM_DEFINITIONS, type ItemId } from '../shared/data/items';
import { generateStageCarouselPlan } from '../shared/data/carouselPlan';
import type { LittleLegendSpeciesId } from '../shared/data/littleLegends';
import type { UnitConfig } from './types';

export interface CarouselSlotItem {
  slotIndex: number;
  config: UnitConfig;
  itemId: ItemId;
  extraItemId?: ItemId;
  angle: number;
  pedestal: TransformNode;
  view: LoadedCharacterView;
  claimed: boolean;
  claimedBy: string | null;
  followWorldPos: Vector3 | null;
}

export interface CarouselBotInput {
  id: string;
  name: string;
  hp: number;
  alive: boolean;
  isRemoteHuman?: boolean;
  littleLegendId?: LittleLegendSpeciesId;
  gateIndex?: number;
}

export interface ServerCarouselSlotInput {
  slotIndex: number;
  configId: string;
  itemId: ItemId;
  extraItemId?: ItemId;
  claimedBy: string | null;
}

interface ActiveCarouselBot {
  id: string;
  name: string;
  isRemoteHuman: boolean;
  gatePos: Vector3;
  avatar: LittleLegendView;
  barrier: Mesh;
  releaseDelay: number;
  released: boolean;
  claimedSlot: CarouselSlotItem | null;
  targetSlotIdx: number | null;
  postClaimStyle?: 'calm' | 'chill' | 'playful';
  postClaimNextMoveAt?: number;
  postClaimMovesLeft?: number;
}

const BOT_BEAST_ROTATION: LittleLegendSpeciesId[] = [
  'qinglong',
  'baihu',
  'zhuque',
  'qilin',
  'taotie',
  'kunpeng',
  'baize',
];

/**
 * Full 8-Player Standalone 3D Shared Draft Sanctuary (独立8人共享选秀圣坛):
 * - Displays ALL 8 players around the gilded Sanctuary perimeter (Human + 7 Mythical Beast Bot Little Legends!)
 * - Each player starts inside an energy release barrier dome that drops in reverse HP order
 * - Released Bot Little Legends physically run across the arena to grab spinning heroes & lead them back
 * - When the Human player grabs a hero, that hero detaches from the wheel and visibly walks behind the
 *   player's Little Legend during the lead-away phase until the timer ends & warps back to the chessboard!
 */
export class CarouselController {
  private scene: Scene;
  private shadowGenerator: ShadowGenerator;
  private sanctuaryRoot: TransformNode;
  private wheelRoot: TransformNode;
  private centerCrystal: Mesh;
  private playerBarrierDome: Mesh;
  private barrierMat: StandardMaterial;
  private slots: CarouselSlotItem[] = [];
  private botParticipants: ActiveCarouselBot[] = [];
  private gatePads: Mesh[] = [];
  private marbleMat: PBRMaterial;
  private goldMat: PBRMaterial;
  private active = false;
  private wheelAngle = 0;
  private elapsed = 0;
  private localElapsed = 0;
  private playerReleaseDelay = 3.0;
  private playerClaimedSlot: CarouselSlotItem | null = null;
  private playerDraftedPayload: { config: UnitConfig; itemId: ItemId; extraItemId?: ItemId } | null = null;
  private postClaimTimer = 0;
  private waitForExternalEnd = false;
  private serverAuthoritative = false;

  public getPlayerDraftedPayload(): { config: UnitConfig; itemId: ItemId; extraItemId?: ItemId } | null {
    return this.playerDraftedPayload;
  }

  public forceAutoDraftIfUnclaimed(): { config: UnitConfig; itemId: ItemId; extraItemId?: ItemId } | undefined {
    if (this.playerDraftedPayload) return this.playerDraftedPayload;
    const free = this.slots.find((s) => !s.claimed) ?? this.slots[0];
    if (!free) return undefined;
    this.detachHeroToFollow(free, 'player');
    this.playerClaimedSlot = free;
    this.playerDraftedPayload = { config: free.config, itemId: free.itemId, extraItemId: free.extraItemId };
    return this.playerDraftedPayload;
  }

  public syncNetworkTime(networkElapsedSec: number, networkMaxDurationSec?: number): void {
    if (!this.active) return;
    if (typeof networkMaxDurationSec === 'number' && networkMaxDurationSec > 0) {
      this.maxDuration = networkMaxDurationSec;
    }
    this.elapsed = Math.max(0, Math.min(this.maxDuration, networkElapsedSec));
  }
  private maxDuration = 24;

  constructor(scene: Scene, shadowGenerator: ShadowGenerator) {
    this.scene = scene;
    this.shadowGenerator = shadowGenerator;

    // 1. Standalone Celestial Draft Sanctuary Platform
    this.sanctuaryRoot = new TransformNode('carouselSanctuaryRoot', scene);
    this.sanctuaryRoot.setEnabled(false);

    const marbleMat = new PBRMaterial('carouselMarbleMat', scene);
    marbleMat.albedoColor = new Color3(0.11, 0.16, 0.27);
    marbleMat.metallic = 0.22;
    marbleMat.roughness = 0.42;
    this.marbleMat = marbleMat;

    const undersideMat = new PBRMaterial('carouselUndersideMat', scene);
    undersideMat.albedoColor = new Color3(0.08, 0.11, 0.2);
    undersideMat.roughness = 0.85;

    const goldMat = new PBRMaterial('carouselGoldMat', scene);
    goldMat.albedoColor = new Color3(0.92, 0.74, 0.34);
    goldMat.emissiveColor = new Color3(0.22, 0.15, 0.03);
    goldMat.metallic = 0.85;
    goldMat.roughness = 0.24;
    this.goldMat = goldMat;

    const platform = MeshBuilder.CreateCylinder(
      'carouselPlatform',
      { diameterTop: 26.5, diameterBottom: 23.5, height: 1.1, tessellation: 36 },
      scene,
    );
    platform.position.y = -0.55;
    platform.material = marbleMat;
    platform.receiveShadows = true;
    platform.parent = this.sanctuaryRoot;
    platform.isPickable = false;

    const cliff = MeshBuilder.CreateCylinder(
      'carouselCliff',
      { diameterTop: 23.0, diameterBottom: 9.0, height: 5.5, tessellation: 18 },
      scene,
    );
    cliff.position.y = -3.8;
    cliff.material = undersideMat;
    cliff.parent = this.sanctuaryRoot;
    cliff.isPickable = false;

    const outerRim = MeshBuilder.CreateTorus(
      'carouselOuterRim',
      { diameter: 26.4, thickness: 0.46, tessellation: 64 },
      scene,
    );
    outerRim.position.y = 0.02;
    outerRim.material = goldMat;
    outerRim.parent = this.sanctuaryRoot;
    outerRim.isPickable = false;

    const innerRim = MeshBuilder.CreateTorus(
      'carouselInnerRim',
      { diameter: 16.5, thickness: 0.18, tessellation: 56 },
      scene,
    );
    innerRim.position.y = 0.04;
    innerRim.material = goldMat;
    innerRim.parent = this.sanctuaryRoot;
    innerRim.isPickable = false;

    const gateGlowMat = new StandardMaterial('carouselGateMat', scene);
    gateGlowMat.emissiveColor = new Color3(0.32, 0.82, 1.0);
    gateGlowMat.disableLighting = true;
    gateGlowMat.alpha = 0.72;

    for (let g = 0; g < 8; g++) {
      const a = (Math.PI * 2 * g) / 8 - Math.PI / 2;
      const gx = Math.cos(a) * 10.6;
      const gz = Math.sin(a) * 10.6;

      const pad = MeshBuilder.CreateCylinder(
        `carouselGatePad_${g}`,
        { diameter: 2.3, height: 0.14, tessellation: 8 },
        scene,
      );
      pad.position.set(gx, 0.07, gz);
      pad.material = g === 0 ? goldMat : marbleMat;
      pad.parent = this.sanctuaryRoot;
      pad.isPickable = false;
      this.gatePads.push(pad);

      const archRing = MeshBuilder.CreateTorus(
        `carouselGateRing_${g}`,
        { diameter: 2.35, thickness: 0.08, tessellation: 20 },
        scene,
      );
      archRing.position.set(gx, 0.16, gz);
      archRing.material = gateGlowMat;
      archRing.parent = this.sanctuaryRoot;
      archRing.isPickable = false;
    }

    this.barrierMat = new StandardMaterial('carouselBarrierMat', scene);
    this.barrierMat.emissiveColor = new Color3(1.0, 0.68, 0.18);
    this.barrierMat.diffuseColor = new Color3(1.0, 0.82, 0.36);
    this.barrierMat.alpha = 0.34;
    this.barrierMat.backFaceCulling = false;

    this.playerBarrierDome = MeshBuilder.CreateSphere(
      'carouselPlayerBarrier',
      { diameter: 3.1, segments: 18 },
      scene,
    );
    this.playerBarrierDome.position.set(0, 1.2, -10.6);
    this.playerBarrierDome.material = this.barrierMat;
    this.playerBarrierDome.parent = this.sanctuaryRoot;
    this.playerBarrierDome.isPickable = false;

    const crystalMat = new StandardMaterial('carouselCenterCrystalMat', scene);
    crystalMat.emissiveColor = new Color3(1.0, 0.82, 0.32);
    crystalMat.diffuseColor = new Color3(1.0, 0.92, 0.55);
    crystalMat.disableLighting = true;

    this.centerCrystal = MeshBuilder.CreatePolyhedron(
      'carouselCenterCrystal',
      { type: 1, size: 1.1 },
      scene,
    );
    this.centerCrystal.scaling.set(0.85, 1.75, 0.85);
    this.centerCrystal.position.set(0, 2.35, 0);
    this.centerCrystal.material = crystalMat;
    this.centerCrystal.parent = this.sanctuaryRoot;
    this.centerCrystal.isPickable = false;

    const altarPedestal = MeshBuilder.CreateCylinder(
      'carouselCenterAltar',
      { diameterTop: 2.1, diameterBottom: 2.8, height: 0.6, tessellation: 8 },
      scene,
    );
    altarPedestal.position.set(0, 0.3, 0);
    altarPedestal.material = goldMat;
    altarPedestal.parent = this.sanctuaryRoot;
    altarPedestal.isPickable = false;

    this.wheelRoot = new TransformNode('carouselWheelRoot', scene);
    this.wheelRoot.parent = this.sanctuaryRoot;

    const discTex = createRuneRingTexture(scene, '#ffd86b');
    const discMat = new StandardMaterial('carouselDiscMat', scene);
    discMat.diffuseTexture = discTex;
    discMat.emissiveTexture = discTex;
    discMat.opacityTexture = discTex;
    discMat.emissiveColor = new Color3(1.0, 0.82, 0.35);
    discMat.disableLighting = true;
    discMat.backFaceCulling = false;

    const centerDisc = MeshBuilder.CreateGround('carouselCenterDisc', { width: 13.4, height: 13.4 }, scene);
    centerDisc.position.y = 0.1;
    centerDisc.material = discMat;
    centerDisc.parent = this.wheelRoot;
    centerDisc.isPickable = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public setIslandVisible(visible: boolean): void {
    this.sanctuaryRoot.setEnabled(visible);
    for (const bot of this.botParticipants) {
      bot.avatar.root.setEnabled(visible);
    }
  }

  public isPlayerReleased(): boolean {
    return this.active && this.localElapsed >= this.playerReleaseDelay;
  }

  public hasPlayerClaimed(): boolean {
    return this.playerClaimedSlot !== null;
  }

  public getReleaseCountdown(): number {
    return Math.max(0, Math.ceil(this.playerReleaseDelay - this.localElapsed));
  }

  public getRemainingSeconds(): number {
    return Math.max(0, Math.ceil(this.maxDuration - this.elapsed));
  }

  public getMaxDuration(): number {
    return this.maxDuration;
  }

  public async startCarousel(
    poolCandidates: UnitConfig[],
    playerReleaseDelaySec: number,
    options?: {
      stageNumber?: number;
      completedItems?: boolean;
      durationSec?: number;
      bots?: CarouselBotInput[];
      playerHp?: number;
      waitForExternalEnd?: boolean;
      serverAuthoritative?: boolean;
      playerGateIndex?: number;
      serverSlots?: ServerCarouselSlotInput[];
      unitConfigLookup?: Record<string, UnitConfig>;
    },
  ): Promise<void> {
    this.stopAndCleanup();
    this.active = true;
    this.wheelAngle = 0;
    this.elapsed = 0;
    this.localElapsed = 0;
    // Strict 3.0s global pre-release lock so ALL 8 players wait 3s before Wave 1 can move!
    const effectivePlayerDelay = Math.max(3.0, playerReleaseDelaySec);
    this.playerReleaseDelay = effectivePlayerDelay;
    this.maxDuration = options?.durationSec ?? 24;
    this.playerClaimedSlot = null;
    this.playerDraftedPayload = null;
    this.postClaimTimer = 0;
    this.waitForExternalEnd = Boolean(options?.waitForExternalEnd);
    this.serverAuthoritative = Boolean(options?.serverAuthoritative ?? options?.waitForExternalEnd);
    this.sanctuaryRoot.setEnabled(true);
    this.playerBarrierDome.isVisible = true;

    // Position the player's own release dome & golden pad at their deterministic gate index!
    const myGateIdx = Math.max(0, Math.min(7, options?.playerGateIndex ?? 0));
    const myGateAngle = (Math.PI * 2 * myGateIdx) / 8 - Math.PI / 2;
    this.playerBarrierDome.position.set(Math.cos(myGateAngle) * 10.6, 1.15, Math.sin(myGateAngle) * 10.6);
    this.gatePads.forEach((pad, idx) => {
      pad.material = idx === myGateIdx ? this.goldMat : this.marbleMat;
    });

    // 1. Spawn ALL 7 Rival Little Legends (REAL Remote Humans using their chosen species + AI Bots!)
    const botList = (options?.bots ?? []).slice(0, 7);
    const botBarrierMat = new StandardMaterial('carouselBotBarrierMat', this.scene);
    botBarrierMat.emissiveColor = new Color3(0.32, 0.82, 1.0);
    botBarrierMat.diffuseColor = new Color3(0.45, 0.88, 1.0);
    botBarrierMat.alpha = 0.28;
    botBarrierMat.backFaceCulling = false;

    const allHps = [options?.playerHp ?? 100, ...botList.filter((b) => b.alive).map((b) => b.hp)];
    let fallbackGateCursor = 0;

    botList.forEach((bot, idx) => {
      if (!bot.alive) return;
      let gateIdx = typeof bot.gateIndex === 'number' ? bot.gateIndex : -1;
      if (gateIdx < 0 || gateIdx > 7 || gateIdx === myGateIdx) {
        while (fallbackGateCursor === myGateIdx) fallbackGateCursor++;
        gateIdx = fallbackGateCursor % 8;
        fallbackGateCursor++;
      }
      const a = (Math.PI * 2 * gateIdx) / 8 - Math.PI / 2;
      const gx = Math.cos(a) * 10.6;
      const gz = Math.sin(a) * 10.6;
      const gatePos = new Vector3(gx, 0.08, gz);
      const species =
        bot.isRemoteHuman && bot.littleLegendId
          ? bot.littleLegendId
          : BOT_BEAST_ROTATION[idx % BOT_BEAST_ROTATION.length];

      const avatar = new LittleLegendView(this.scene, this.shadowGenerator, `cbot_${bot.id}_${idx}`, species, gatePos);
      avatar.root.scaling.setAll(bot.isRemoteHuman ? 0.92 : 0.84);
      // Face inward toward the golden crystal center!
      avatar.teleportTo(gx, gz, Math.atan2(-gx, -gz));

      const barrier = MeshBuilder.CreateSphere(`cbotBarrier_${idx}`, { diameter: 2.8, segments: 14 }, this.scene);
      barrier.position.set(gx, 1.15, gz);
      barrier.material = botBarrierMat;
      barrier.parent = this.sanctuaryRoot;
      barrier.isPickable = false;

      const lowerCount = allHps.filter((hp) => hp < bot.hp).length;
      // Everyone waits at least 3.0s before Wave 1 releases, then +2.0s per HP wave
      const delay = Math.min(11.0, 3.0 + Math.floor(lowerCount / 2) * 2.0 + (idx % 2) * 0.35);

      this.botParticipants.push({
        id: bot.id,
        name: bot.name,
        isRemoteHuman: Boolean(bot.isRemoteHuman),
        gatePos,
        avatar,
        barrier,
        releaseDelay: delay,
        released: false,
        claimedSlot: null,
        targetSlotIdx: null,
      });
    });

    // 2. Spawn 9 Rotating 3D Carousel Champions simultaneously (authoritative server slots when multi-human!)
    const count = 9;
    const orbitRadius = 5.4;

    const fallbackStage = options?.stageNumber ?? (options?.completedItems ? 4 : 2);
    const localPlan = generateStageCarouselPlan(fallbackStage, Math.random, count);
    const slotDefs =
      options?.serverSlots && options.serverSlots.length === count && options.unitConfigLookup
        ? options.serverSlots.map((ss, i) => ({
            i: ss.slotIndex,
            cfg: options.unitConfigLookup![ss.configId] ?? poolCandidates[i % poolCandidates.length],
            itemId: ss.itemId,
            extraItemId: ss.extraItemId,
            angle: (Math.PI * 2 * i) / count,
          }))
        : localPlan.map((lp, i) => ({
            i: lp.slotIndex,
            cfg: options?.unitConfigLookup?.[lp.configId] ?? poolCandidates[i % poolCandidates.length],
            itemId: lp.itemId,
            extraItemId: lp.extraItemId,
            angle: (Math.PI * 2 * i) / count,
          }));

    const loadedSlots = await Promise.all(
      slotDefs.map(async ({ i, cfg, itemId, extraItemId, angle }) => {
        const pedestal = new TransformNode(`carouselSlot_${i}`, this.scene);
        pedestal.parent = this.wheelRoot;
        pedestal.position.set(Math.cos(angle) * orbitRadius, 0.04, Math.sin(angle) * orbitRadius);

        // Official TFT Carousel Cost-Tier Energy Aura Ring (NO white hex pedestal — champions walk directly on the floor!)
        const costColorHex =
          cfg.cost === 5
            ? '#f97316'
            : cfg.cost === 4
              ? '#a855f7'
              : cfg.cost === 3
                ? '#3b82f6'
                : cfg.cost === 2
                  ? '#22c55e'
                  : '#f1f5f9';
        const costCol = Color3.FromHexString(costColorHex);
        // 1. Subtle floor rune glow
        const runeDiscTex = createRuneRingTexture(this.scene, costColorHex);
        const runeDiscMat = new StandardMaterial(`carouselRuneDiscMat_${i}_${Date.now()}`, this.scene);
        runeDiscMat.diffuseTexture = runeDiscTex;
        runeDiscMat.opacityTexture = runeDiscTex;
        runeDiscMat.emissiveColor = costCol.scale(0.95);
        runeDiscMat.backFaceCulling = false;
        runeDiscMat.alpha = 0.72;
        const runeDisc = MeshBuilder.CreateGround(`carouselRuneDisc_${i}`, { width: 1.95, height: 1.95 }, this.scene);
        runeDisc.position.set(0, 0.03, 0);
        runeDisc.material = runeDiscMat;
        runeDisc.parent = pedestal;
        runeDisc.isPickable = false;

        // 2. Crisp beveled outer energy rim flush with floor
        const ringMat = new StandardMaterial(`carouselCostRingMat_${i}_${Date.now()}`, this.scene);
        ringMat.diffuseColor = costCol;
        ringMat.emissiveColor = costCol.scale(1.1);
        ringMat.specularColor = Color3.White();
        const costRing = MeshBuilder.CreateTorus(
          `carouselCostRing_${i}`,
          { diameter: 1.78, thickness: 0.07, tessellation: 32 },
          this.scene,
        );
        costRing.position.set(0, 0.05, 0);
        costRing.material = ringMat;
        costRing.parent = pedestal;
        costRing.isPickable = false;

        // 3. 6 crystalline floating energy motes around the floor rim
        const moteMat = new StandardMaterial(`carouselMoteMat_${i}_${Date.now()}`, this.scene);
        moteMat.emissiveColor = Color3.Lerp(costCol, Color3.White(), 0.45);
        moteMat.alpha = 0.9;
        for (let m = 0; m < 6; m++) {
          const ma = (Math.PI * 2 * m) / 6;
          const mote = MeshBuilder.CreatePolyhedron(`carouselMote_${i}_${m}`, { type: 1, size: 0.065 }, this.scene);
          mote.position.set(Math.cos(ma) * 0.88, 0.14 + (m % 2) * 0.12, Math.sin(ma) * 0.88);
          mote.material = moteMat;
          mote.parent = pedestal;
          mote.isPickable = false;
        }

        const view = await loadCharacterView(
          this.scene,
          cfg.modelKey,
          `carousel_${i}_${Date.now()}`,
          'player',
          this.shadowGenerator,
        );
        if (!this.active) {
          view.dispose();
          pedestal.dispose();
          return null;
        }
        view.root.parent = pedestal;
        view.root.position.set(0, 0.02, 0);
        // Face tangentially forward along the wheel's rotation direction (dx = +sin(angle), dz = -cos(angle))
        view.root.rotation.y = Math.atan2(Math.sin(angle), -Math.cos(angle));
        view.setStarVisual(1, cfg.role, cfg.cost);
        view.playAnim('move', 0.96, true);

        return {
          slotIndex: i,
          config: cfg,
          itemId,
          extraItemId,
          angle,
          pedestal,
          view,
          claimed: false,
          claimedBy: null,
          followWorldPos: null,
        } as CarouselSlotItem;
      }),
    );

    if (!this.active) return;
    for (const slot of loadedSlots) {
      if (slot) this.slots.push(slot);
    }
  }

  private detachHeroToFollow(slot: CarouselSlotItem, ownerId: string): void {
    const absPos = slot.pedestal.getAbsolutePosition().clone();
    slot.claimed = true;
    slot.claimedBy = ownerId;
    slot.pedestal.setEnabled(false);
    // Re-parent hero to sanctuaryRoot so it visibly walks behind the Little Legend who drafted it!
    slot.view.root.parent = this.sanctuaryRoot;
    slot.view.root.position.set(absPos.x, 0.1, absPos.z);
    slot.followWorldPos = new Vector3(absPos.x, 0.1, absPos.z);
    slot.view.playAnim('move', 1.15, true);
  }

  private updateFollowingHero(slot: CarouselSlotItem, leaderPos: Vector3, dt: number): void {
    if (!slot.followWorldPos) return;
    const dx = leaderPos.x - slot.followWorldPos.x;
    const dz = leaderPos.z - slot.followWorldPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.55) {
      const step = Math.min(dist - 1.35, 7.6 * dt);
      slot.followWorldPos.x += (dx / dist) * step;
      slot.followWorldPos.z += (dz / dist) * step;
      slot.view.root.position.set(slot.followWorldPos.x, 0.1, slot.followWorldPos.z);
      slot.view.root.rotation.y = Math.atan2(dx, dz);
    } else {
      slot.view.playAnim('victory', 1.0);
    }
  }

  /**
   * Synchronizes ALL 7 rivals (BOTH real remote humans AND server-authoritative AI Bots!)
   * onto the shared 3D Carousel sanctuary from live SSE `carousel_state` / `/sync` packets!
   */
  public syncRemoteParticipants(
    remotes: Array<{ id: string; x: number; z: number; released?: boolean; littleLegendId?: LittleLegendSpeciesId }>,
    serverSlots?: Array<{ slotIndex: number; claimedBy: string | null }>,
    localAccountId?: string,
  ): void {
    if (!this.active) return;
    const remoteMap = new Map(remotes.map((r) => [r.id, r]));
    for (const participant of this.botParticipants) {
      // In server-authoritative online matches, BOTH remote humans AND AI bots are driven 100% by server state!
      if (!this.serverAuthoritative && !participant.isRemoteHuman) continue;
      const r = remoteMap.get(participant.id);
      if (!r) continue;
      if (r.littleLegendId) {
        participant.avatar.setSpecies(r.littleLegendId, false);
      }
      const distFromGate = Math.hypot(r.x - participant.gatePos.x, r.z - participant.gatePos.z);
      const isReleasedNow = typeof r.released === 'boolean' ? r.released : distFromGate > 0.65;
      if (isReleasedNow && !participant.released) {
        participant.released = true;
        participant.barrier.isVisible = false;
      }
      if (isReleasedNow) {
        const cur = participant.avatar.getPosition();
        const dist = Math.hypot(cur.x - r.x, cur.z - r.z);
        // Ignore sub-0.38 micro-deltas so Bots glide smoothly with zero short-step jitter!
        // CRITICAL: 3rd param of moveTo(x, z, clampRadius) is clampRadius (11.8), NOT speed!
        if (dist > 0.38) {
          participant.avatar.moveTo(r.x, r.z, 11.8);
        }
      }
    }

    if (Array.isArray(serverSlots)) {
      for (const ss of serverSlots) {
        if (!ss.claimedBy) continue;
        const localSlot = this.slots.find((s) => s.slotIndex === ss.slotIndex);
        if (!localSlot || localSlot.claimed) continue;
        if (localAccountId && ss.claimedBy === localAccountId) {
          this.detachHeroToFollow(localSlot, 'player');
          this.playerClaimedSlot = localSlot;
          this.playerDraftedPayload = {
            config: localSlot.config,
            itemId: localSlot.itemId,
            extraItemId: localSlot.extraItemId,
          };
          continue;
        }
        const claimant = this.botParticipants.find((b) => b.id === ss.claimedBy);
        this.detachHeroToFollow(localSlot, ss.claimedBy);
        if (claimant) {
          claimant.claimedSlot = localSlot;
          claimant.released = true;
          claimant.barrier.isVisible = false;
          claimant.avatar.triggerEmote();
        }
      }
    }
  }

  public update(
    dt: number,
    playerAvatarPos: Vector3,
    externalElapsedSec?: number,
  ): {
    playerJustPicked?: { slotIndex: number; config: UnitConfig; itemId: ItemId; extraItemId?: ItemId };
    playerDrafted?: { config: UnitConfig; itemId: ItemId; extraItemId?: ItemId };
    botDrafted?: {
      botId: string;
      botName: string;
      configId: string;
      heroName: string;
      itemId: ItemId;
      extraItemId?: ItemId;
      itemName: string;
    };
    finished: boolean;
  } {
    if (!this.active) return { finished: false };

    this.localElapsed += dt;

    if (typeof externalElapsedSec === 'number' && Number.isFinite(externalElapsedSec)) {
      // Strictly monotonic elapsed time: NEVER jump backwards when server transitions from 'prep' -> 'transition'
      // (which resets server phaseStartedAt), eliminating mid-spin / end-of-carousel hero teleports!
      const nextElapsed = Math.max(this.elapsed + dt, externalElapsedSec);
      const targetAngle = nextElapsed * 0.42;
      if (this.elapsed <= 0.001 && this.wheelAngle === 0) {
        this.wheelAngle = targetAngle;
      } else {
        // Advance smoothly at constant angular velocity with tiny gentle catch-up (never teleporting!)
        this.wheelAngle += dt * 0.42;
        const drift = targetAngle - this.wheelAngle;
        if (Math.abs(drift) > 0.01 && Math.abs(drift) < 1.2) {
          this.wheelAngle += drift * Math.min(1, dt * 2.2);
        }
      }
      this.elapsed = nextElapsed;
    } else {
      this.elapsed += dt;
      this.wheelAngle += dt * 0.42;
    }
    this.wheelRoot.rotation.y = this.wheelAngle;
    this.centerCrystal.rotation.y -= dt * 0.9;
    this.centerCrystal.position.y = 2.35 + Math.sin(this.elapsed * 2.6) * 0.22;

    // Tick natural forward-walking procedural animations on all carousel champions!
    for (const s of this.slots) {
      s.view.updateVisualEffects(dt);
    }

    if (this.playerBarrierDome.isVisible && this.isPlayerReleased()) {
      this.playerBarrierDome.isVisible = false;
    }

    let playerJustPicked:
      | { slotIndex: number; config: UnitConfig; itemId: ItemId; extraItemId?: ItemId }
      | undefined;
    let botDrafted:
      | {
          botId: string;
          botName: string;
          configId: string;
          heroName: string;
          itemId: ItemId;
          extraItemId?: ItemId;
          itemName: string;
        }
      | undefined;

    // 1. Update ALL 7 Rival Little Legends:
    //    - Online authoritative matches (`this.serverAuthoritative = true`): BOTH remote humans AND AI bots
    //      are driven 100% by real-time server `littleLegendPos` & `serverSlots` (zero fake local illusion!).
    //    - Pure offline fallback: local AI bots release -> run to hero -> grab & lead back!
    for (const bot of this.botParticipants) {
      bot.avatar.update(dt);

      if (this.serverAuthoritative || bot.isRemoteHuman) {
        if (bot.claimedSlot) {
          this.updateFollowingHero(bot.claimedSlot, bot.avatar.getPosition(), dt);
        }
        continue;
      }

      if (!bot.released && this.localElapsed >= bot.releaseDelay) {
        bot.released = true;
        bot.barrier.isVisible = false;
      }

      if (bot.released && !bot.claimedSlot) {
        // Keep at least 1 hero available if human hasn't picked yet
        const unclaimed = this.slots.filter((s) => !s.claimed);
        if (unclaimed.length > (this.playerClaimedSlot ? 0 : 1)) {
          let targetSlot =
            bot.targetSlotIdx !== null
              ? unclaimed.find((s) => s.slotIndex === bot.targetSlotIdx) ?? null
              : null;
          if (!targetSlot) {
            // Pick closest unclaimed hero on the rotating wheel
            const bPos = bot.avatar.getPosition();
            let bestDist = Infinity;
            for (const s of unclaimed) {
              const sp = s.pedestal.getAbsolutePosition();
              const d = Math.hypot(sp.x - bPos.x, sp.z - bPos.z);
              if (d < bestDist) {
                bestDist = d;
                targetSlot = s;
              }
            }
            bot.targetSlotIdx = targetSlot ? targetSlot.slotIndex : null;
          }

          if (targetSlot) {
            const sp = targetSlot.pedestal.getAbsolutePosition();
            bot.avatar.moveTo(sp.x, sp.z, 11.4);
            const bPos = bot.avatar.getPosition();
            if (Math.hypot(sp.x - bPos.x, sp.z - bPos.z) <= 1.85) {
              this.detachHeroToFollow(targetSlot, bot.id);
              bot.claimedSlot = targetSlot;
              const styleRoll = Math.random();
              bot.postClaimStyle = styleRoll < 0.58 ? 'calm' : styleRoll < 0.86 ? 'chill' : 'playful';
              bot.postClaimMovesLeft =
                bot.postClaimStyle === 'calm' ? 0 : bot.postClaimStyle === 'chill' ? 1 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2);
              // Staggered organic return to outer sector (some return immediately, some pause briefly or pick a nearby rim spot)
              const jitterAngle = (Math.random() - 0.5) * 0.45;
              const baseAngle = Math.atan2(bot.gatePos.z, bot.gatePos.x) + jitterAngle;
              const rimR = 9.2 + Math.random() * 1.6;
              bot.avatar.moveTo(Math.cos(baseAngle) * rimR, Math.sin(baseAngle) * rimR, 11.4);
              bot.postClaimNextMoveAt = this.elapsed + 3.8 + Math.random() * 5.2;
              if (Math.random() < 0.55) bot.avatar.triggerEmote();
              botDrafted = {
                botId: bot.id,
                botName: bot.name,
                configId: targetSlot.config.id,
                heroName: targetSlot.config.name,
                itemId: targetSlot.itemId,
                extraItemId: targetSlot.extraItemId,
                itemName: ITEM_DEFINITIONS[targetSlot.itemId]?.shortName ?? targetSlot.itemId,
              };
            }
          }
        }
      } else if (bot.claimedSlot) {
        this.updateFollowingHero(bot.claimedSlot, bot.avatar.getPosition(), dt);
        if (
          !bot.isRemoteHuman &&
          bot.postClaimStyle &&
          bot.postClaimStyle !== 'calm' &&
          (bot.postClaimMovesLeft ?? 0) > 0 &&
          this.elapsed >= (bot.postClaimNextMoveAt ?? 999)
        ) {
          bot.postClaimMovesLeft = (bot.postClaimMovesLeft ?? 1) - 1;
          bot.postClaimNextMoveAt = this.elapsed + 4.2 + Math.random() * 5.6;
          const a = Math.atan2(bot.gatePos.z, bot.gatePos.x) + (Math.random() - 0.5) * 0.7;
          const r = 8.4 + Math.random() * 2.3;
          bot.avatar.moveTo(Math.cos(a) * r, Math.sin(a) * r, 11.4);
        }
      }
    }

    // 2. Check if released Human Little Legend touches an unclaimed rotating hero!
    if (!this.playerClaimedSlot && this.isPlayerReleased()) {
      for (const s of this.slots) {
        if (s.claimed) continue;
        const worldPos = s.pedestal.getAbsolutePosition();
        const dist = Math.hypot(playerAvatarPos.x - worldPos.x, playerAvatarPos.z - worldPos.z);
        if (dist <= 1.9) {
          this.detachHeroToFollow(s, 'player');
          this.playerClaimedSlot = s;
          this.playerDraftedPayload = { config: s.config, itemId: s.itemId, extraItemId: s.extraItemId };
          this.postClaimTimer = 3.0; // Synchronized 3-second fast finish once ALL players finish picking!
          playerJustPicked = { slotIndex: s.slotIndex, config: s.config, itemId: s.itemId, extraItemId: s.extraItemId };
          break;
        }
      }
    } else if (this.playerClaimedSlot) {
      // Hero visibly follows behind the player's Little Legend!
      this.updateFollowingHero(this.playerClaimedSlot, playerAvatarPos, dt);
    }

    // 3. Auto-draft if full Carousel timer runs out
    if (!this.playerClaimedSlot && this.elapsed >= this.maxDuration) {
      const free = this.slots.find((s) => !s.claimed);
      if (free) {
        this.detachHeroToFollow(free, 'player');
        this.playerClaimedSlot = free;
        this.playerDraftedPayload = { config: free.config, itemId: free.itemId, extraItemId: free.extraItemId };
        playerJustPicked = {
          slotIndex: free.slotIndex,
          config: free.config,
          itemId: free.itemId,
          extraItemId: free.extraItemId,
        };
      }
    }

    // Authentic 《星穹弈境 / 星穹弈境》 Carousel Sync:
    // - In multi-human online matches (`waitForExternalEnd = true`), NEVER leave early when one player picks;
    //   wait for the server authoritative clock to finish `transition` so ALL humans return together on the exact same tick!
    // - In solo matches, ONLY start the 1.8s synchronized exit countdown AFTER BOTH human AND all alive bots have picked!
    const allBotsPicked = this.botParticipants.every((b) => b.claimedSlot !== null);
    if (!this.waitForExternalEnd && this.playerClaimedSlot !== null && allBotsPicked) {
      // Accelerate countdown straight down to 3s once EVERY player has picked (Item #6)!
      if (this.maxDuration - this.elapsed > 3.0) {
        this.maxDuration = this.elapsed + Math.min(3.0, this.postClaimTimer);
      }
      this.postClaimTimer = Math.max(0, this.postClaimTimer - dt);
    }
    const finished = this.waitForExternalEnd
      ? false
      : this.elapsed >= this.maxDuration ||
        (this.playerClaimedSlot !== null && allBotsPicked && this.postClaimTimer <= 0);

    return {
      playerJustPicked,
      playerDrafted: finished ? this.playerDraftedPayload ?? undefined : undefined,
      botDrafted,
      finished,
    };
  }

  public getSlotsForProjection(): CarouselSlotItem[] {
    return this.slots.filter((s) => !s.claimed);
  }

  /**
   * For any alive AI bot that didn't reach a hero before Carousel ended,
   * auto-assign an unclaimed rotating hero + item identically to a human timeout!
   */
  public collectUnpickedBotAutoDrafts(): Array<{
    botId: string;
    configId: string;
    itemId: ItemId;
    extraItemId?: ItemId;
  }> {
    const out: Array<{ botId: string; configId: string; itemId: ItemId; extraItemId?: ItemId }> = [];
    for (const bot of this.botParticipants) {
      if (bot.isRemoteHuman || bot.claimedSlot) continue;
      const free = this.slots.find((s) => !s.claimed);
      if (!free) break;
      free.claimed = true;
      bot.claimedSlot = free;
      out.push({
        botId: bot.id,
        configId: free.config.id,
        itemId: free.itemId,
        extraItemId: free.extraItemId,
      });
    }
    return out;
  }

  public stopAndCleanup(): void {
    this.active = false;
    this.sanctuaryRoot.setEnabled(false);
    for (const s of this.slots) {
      s.view.dispose();
      s.pedestal.dispose();
    }
    this.slots = [];
    for (const b of this.botParticipants) {
      b.avatar.dispose();
      b.barrier.dispose();
    }
    this.botParticipants = [];
    this.playerClaimedSlot = null;
    this.playerDraftedPayload = null;
  }
}
