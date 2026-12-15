import {
  Color3,
  Color4,
  Layer,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { createRuneRingTexture, createSoftParticleTexture } from './proceduralTextures';

/**
 * Dedicated 3D Floating Fantasy Starlight Sanctuary Pedestal for the Lobby Screen.
 * Completely separate from the Combat Chessboard! Blends seamlessly over the
 * painted Hextech Sanctuary sky/citadel backdrop with:
 * - Sculpted obsidian & brushed-gold hexagonal dais
 * - Dual counter-rotating glowing golden & azure arcane runic rings
 * - 6 levitating glowing Hextech crystal spires gently bobbing in orbit
 * - Rising golden starlight dust particles
 */
export class LobbySanctuary {
  private root: TransformNode;
  private bgLayer: Layer;
  private roomBgLayer: Layer;
  private isRoomMode = false;
  private innerRuneRing: Mesh;
  private outerRuneRing: Mesh;
  private crystalOrbit: TransformNode;
  private crystals: Array<{ mesh: Mesh; baseY: number; phase: number }> = [];
  private particles: ParticleSystem;
  private elapsed = 0;
  private visible = false;

  constructor(scene: Scene, shadowGenerator: ShadowGenerator) {
    this.bgLayer = new Layer('lobbyFantasyBgLayer', '/assets/lobby-sanctuary-bg.jpg', scene, true);
    this.bgLayer.layerMask = 0;
    this.roomBgLayer = new Layer('roomSanctuaryBgLayer', '/assets/images/arenas/room_gathering_hall.jpg', scene, true);
    this.roomBgLayer.layerMask = 0;

    this.root = new TransformNode('lobbySanctuaryRoot', scene);
    this.root.position.set(0, -0.35, -1.6);

    // Sculpted obsidian-sapphire floating dais
    const stoneMat = new PBRMaterial('sanctuaryStoneMat', scene);
    stoneMat.albedoColor = new Color3(0.11, 0.16, 0.27);
    stoneMat.metallic = 0.26;
    stoneMat.roughness = 0.44;

    const goldMat = new PBRMaterial('sanctuaryGoldMat', scene);
    goldMat.albedoColor = new Color3(0.95, 0.76, 0.34);
    goldMat.emissiveColor = new Color3(0.28, 0.2, 0.04);
    goldMat.metallic = 0.88;
    goldMat.roughness = 0.24;

    const daisTop = MeshBuilder.CreateCylinder(
      'sanctuaryDaisTop',
      { diameterTop: 6.2, diameterBottom: 6.8, height: 0.42, tessellation: 8 },
      scene,
    );
    daisTop.position.y = -0.22;
    daisTop.material = stoneMat;
    daisTop.receiveShadows = true;
    daisTop.isPickable = false;
    daisTop.parent = this.root;

    const daisLower = MeshBuilder.CreateCylinder(
      'sanctuaryDaisLower',
      { diameterTop: 5.4, diameterBottom: 1.6, height: 2.1, tessellation: 8 },
      scene,
    );
    daisLower.position.y = -1.45;
    daisLower.material = stoneMat;
    daisLower.isPickable = false;
    daisLower.parent = this.root;

    const goldRim = MeshBuilder.CreateTorus(
      'sanctuaryGoldRim',
      { diameter: 6.35, thickness: 0.16, tessellation: 40 },
      scene,
    );
    goldRim.position.y = -0.02;
    goldRim.material = goldMat;
    goldRim.isPickable = false;
    goldRim.parent = this.root;

    // Inner glowing cyan arcane rune disc
    const cyanTex = createRuneRingTexture(scene, '#52e3ff');
    const innerMat = new StandardMaterial('sanctuaryInnerRuneMat', scene);
    innerMat.diffuseTexture = cyanTex;
    innerMat.emissiveTexture = cyanTex;
    innerMat.opacityTexture = cyanTex;
    innerMat.emissiveColor = new Color3(0.35, 0.88, 1.0);
    innerMat.disableLighting = true;
    innerMat.backFaceCulling = false;

    this.innerRuneRing = MeshBuilder.CreateGround('sanctuaryInnerRune', { width: 5.2, height: 5.2 }, scene);
    this.innerRuneRing.position.y = 0.04;
    this.innerRuneRing.material = innerMat;
    this.innerRuneRing.isPickable = false;
    this.innerRuneRing.parent = this.root;

    // Outer floating golden celestial compass ring
    const goldTex = createRuneRingTexture(scene, '#ffd55e');
    const outerMat = new StandardMaterial('sanctuaryOuterRuneMat', scene);
    outerMat.diffuseTexture = goldTex;
    outerMat.emissiveTexture = goldTex;
    outerMat.opacityTexture = goldTex;
    outerMat.emissiveColor = new Color3(1.0, 0.82, 0.34);
    outerMat.disableLighting = true;
    outerMat.backFaceCulling = false;

    this.outerRuneRing = MeshBuilder.CreateGround('sanctuaryOuterRune', { width: 8.4, height: 8.4 }, scene);
    this.outerRuneRing.position.y = 0.02;
    this.outerRuneRing.material = outerMat;
    this.outerRuneRing.isPickable = false;
    this.outerRuneRing.parent = this.root;

    // 6 Levitating Glowing Hextech Crystals orbiting the dais
    this.crystalOrbit = new TransformNode('sanctuaryCrystalOrbit', scene);
    this.crystalOrbit.parent = this.root;

    const cyanCrystalMat = new PBRMaterial('sanctuaryCyanCryMat', scene);
    cyanCrystalMat.albedoColor = new Color3(0.42, 0.88, 1.0);
    cyanCrystalMat.emissiveColor = new Color3(0.18, 0.62, 0.96);
    cyanCrystalMat.metallic = 0.25;
    cyanCrystalMat.roughness = 0.15;

    const goldCrystalMat = new PBRMaterial('sanctuaryGoldCryMat', scene);
    goldCrystalMat.albedoColor = new Color3(1.0, 0.82, 0.34);
    goldCrystalMat.emissiveColor = new Color3(0.72, 0.48, 0.08);
    goldCrystalMat.metallic = 0.35;
    goldCrystalMat.roughness = 0.18;

    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      const radius = 4.35;
      const cry = MeshBuilder.CreatePolyhedron(`sanctuaryCrystal_${i}`, { type: 1, size: 0.42 }, scene);
      const baseY = 1.05 + (i % 2) * 0.55;
      cry.position.set(Math.cos(ang) * radius, baseY, Math.sin(ang) * radius);
      cry.scaling.set(0.62, 1.85, 0.62);
      cry.material = i % 2 === 0 ? cyanCrystalMat : goldCrystalMat;
      cry.isPickable = false;
      cry.parent = this.crystalOrbit;
      shadowGenerator.addShadowCaster(cry);
      this.crystals.push({ mesh: cry, baseY, phase: i * 1.05 });
    }

    // Golden & azure ascending starlight sparkles
    this.particles = new ParticleSystem('sanctuaryStarlight', 90, scene);
    this.particles.particleTexture = createSoftParticleTexture(scene);
    this.particles.emitter = new Vector3(0, -0.1, -1.6);
    this.particles.minEmitBox = new Vector3(-3.6, 0, -3.6);
    this.particles.maxEmitBox = new Vector3(3.6, 0.4, 3.6);
    this.particles.color1 = new Color4(1.0, 0.88, 0.46, 0.72);
    this.particles.color2 = new Color4(0.46, 0.9, 1.0, 0.65);
    this.particles.colorDead = new Color4(0.45, 0.85, 1.0, 0.0);
    this.particles.minSize = 0.07;
    this.particles.maxSize = 0.19;
    this.particles.minLifeTime = 2.0;
    this.particles.maxLifeTime = 4.2;
    this.particles.emitRate = 24;
    this.particles.direction1 = new Vector3(-0.15, 0.65, -0.15);
    this.particles.direction2 = new Vector3(0.15, 1.35, 0.15);
    this.particles.minEmitPower = 0.45;
    this.particles.maxEmitPower = 0.95;

    this.setVisible(false);
  }

  public setRoomMode(inRoom: boolean): void {
    this.isRoomMode = inRoom;
    if (this.visible) {
      // Hide Lobby's rotating golden pedestal & orbiting crystals when inside the Gathering Room!
      this.root.setEnabled(!inRoom);
      this.bgLayer.layerMask = inRoom ? 0 : 0x0fffffff;
      this.roomBgLayer.layerMask = inRoom ? 0x0fffffff : 0;
      if (inRoom) {
        this.particles.stop();
      } else {
        this.particles.start();
      }
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.setEnabled(visible && !this.isRoomMode);
    this.bgLayer.layerMask = visible && !this.isRoomMode ? 0x0fffffff : 0;
    this.roomBgLayer.layerMask = visible && this.isRoomMode ? 0x0fffffff : 0;
    if (visible && !this.isRoomMode) {
      this.particles.start();
    } else {
      this.particles.stop();
    }
  }

  public update(dt: number): void {
    if (!this.visible) return;
    this.elapsed += dt;
    this.innerRuneRing.rotation.y += dt * 0.42;
    this.outerRuneRing.rotation.y -= dt * 0.24;
    this.crystalOrbit.rotation.y += dt * 0.22;
    for (const c of this.crystals) {
      c.mesh.position.y = c.baseY + Math.sin(this.elapsed * 2.1 + c.phase) * 0.24;
      c.mesh.rotation.y += dt * 0.85;
    }
  }

  public dispose(): void {
    this.particles.dispose();
    this.bgLayer.dispose();
    this.roomBgLayer.dispose();
    this.root.dispose(false, true);
  }
}
