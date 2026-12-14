import { useEffect, useRef } from 'react';
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  Vector3,
} from '@babylonjs/core';
import { LittleLegendView } from './LittleLegendView';
import {
  LITTLE_LEGEND_MAP,
  LITTLE_LEGEND_RARITY_META,
  type LittleLegendSpeciesId,
} from '../shared/data/littleLegends';

/**
 * Shared Offscreen 3D Portrait Studio for ALL 28 Little Legends!
 * Renders the ACTUAL 3D Babylon.js LittleLegendView mesh with studio 3-point lighting
 * and caches crisp 200x200 PNG data URLs so every card & gacha flip displays the real 3D model!
 */
const portraitCache = new Map<string, string>();
let snapshotEngine: Engine | null = null;
let snapshotCanvas: HTMLCanvasElement | null = null;
let snapshotScene: Scene | null = null;
let snapshotLight: DirectionalLight | null = null;
let snapshotShadow: ShadowGenerator | null = null;
let snapshotLegend: LittleLegendView | null = null;
let snapshotQueue: Promise<void> = Promise.resolve();

function ensureSnapshotStudio(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (snapshotEngine && snapshotScene && snapshotLegend) return true;
  try {
    snapshotCanvas = document.createElement('canvas');
    snapshotCanvas.width = 200;
    snapshotCanvas.height = 200;
    snapshotEngine = new Engine(snapshotCanvas, true, {
      preserveDrawingBuffer: true,
      alpha: true,
      antialias: true,
    });
    snapshotScene = new Scene(snapshotEngine);
    snapshotScene.clearColor = new Color4(0.04, 0.08, 0.16, 0.0);
    snapshotScene.createDefaultEnvironment({ createGround: false, createSkybox: false });

    const cam = new ArcRotateCamera('llSnapCam', -Math.PI / 2 + 0.32, 1.24, 4.15, new Vector3(0, 0.92, 0), snapshotScene);
    cam.fov = 0.62;

    const hemi = new HemisphericLight('llSnapHemi', new Vector3(0.2, 1, 0.3), snapshotScene);
    hemi.intensity = 1.85;
    hemi.diffuse = new Color3(1, 1, 1);
    hemi.groundColor = new Color3(0.45, 0.52, 0.68);

    snapshotLight = new DirectionalLight('llSnapDir', new Vector3(-0.4, -0.9, 0.9), snapshotScene);
    snapshotLight.position = new Vector3(2.5, 5.5, -4.5);
    snapshotLight.intensity = 1.9;
    snapshotShadow = new ShadowGenerator(256, snapshotLight);

    snapshotLegend = new LittleLegendView(
      snapshotScene,
      snapshotShadow,
      'portrait_studio',
      'yuntuan',
      new Vector3(0, 0, 0),
      1,
    );
    snapshotLegend.teleportTo(0, 0, Math.PI);
    return true;
  } catch {
    return false;
  }
}

export function getCachedLittleLegendPortrait(speciesId: LittleLegendSpeciesId, star: 1 | 2 | 3 = 1): string | undefined {
  return portraitCache.get(`${speciesId}_${star}`);
}

export function renderLittleLegendPortrait(
  speciesId: LittleLegendSpeciesId,
  star: 1 | 2 | 3 = 1,
): Promise<string | null> {
  const key = `${speciesId}_${star}`;
  const existing = portraitCache.get(key);
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    snapshotQueue = snapshotQueue.then(async () => {
      const again = portraitCache.get(key);
      if (again) {
        resolve(again);
        return;
      }
      if (!ensureSnapshotStudio() || !snapshotScene || !snapshotCanvas || !snapshotLegend) {
        resolve(null);
        return;
      }
      try {
        snapshotLegend.setSpecies(speciesId, false, star);
        snapshotLegend.teleportTo(0, 0, Math.PI * 0.86);
        // CRITICAL: wait for PBR shaders of newly built meshes to finish compiling before capturing!
        await snapshotScene.whenReadyAsync();
        snapshotLegend.update(0.016);
        snapshotScene.render();
        snapshotScene.render();
        const url = snapshotCanvas.toDataURL('image/png');
        portraitCache.set(key, url);
        resolve(url);
      } catch {
        resolve(null);
      }
    });
  });
}

interface LittleLegendStage3DProps {
  speciesId: LittleLegendSpeciesId;
  star: 1 | 2 | 3;
  height?: number;
}

/**
 * Live interactive rotating 3D Babylon.js Showcase Pedestal for the Collection Room
 * (modeled after 《金铲铲之战》 藏品室 3D Preview!). Click pedestal to trigger signature emote!
 */
export function LittleLegendStage3D({ speciesId, star, height = 270 }: LittleLegendStage3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const legendRef = useRef<LittleLegendView | null>(null);
  const pedestalMatRef = useRef<PBRMaterial | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: Engine | null = null;
    try {
      engine = new Engine(canvas, true, { alpha: true, antialias: true });
      const scene = new Scene(engine);
      scene.clearColor = new Color4(0, 0, 0, 0);

      const cam = new ArcRotateCamera('llStageCam', -Math.PI / 2, 1.24, 4.7, new Vector3(0, 0.98, 0), scene);
      cam.attachControl(canvas, false);
      cam.lowerRadiusLimit = 3.2;
      cam.upperRadiusLimit = 6.2;
      cam.lowerBetaLimit = 0.75;
      cam.upperBetaLimit = 1.48;
      cam.wheelDeltaPercentage = 0.02;

      const hemi = new HemisphericLight('llStageHemi', new Vector3(0.2, 1, 0.3), scene);
      hemi.intensity = 1.25;
      hemi.groundColor = new Color3(0.18, 0.24, 0.38);

      const dir = new DirectionalLight('llStageDir', new Vector3(-0.6, -1.2, 0.8), scene);
      dir.position = new Vector3(4, 7, -4);
      dir.intensity = 1.35;
      const sg = new ShadowGenerator(512, dir);

      // Ornate gilded showcase pedestal
      const ped = MeshBuilder.CreateCylinder('llStagePedestal', { diameterTop: 2.35, diameterBottom: 2.65, height: 0.24, tessellation: 32 }, scene);
      ped.position.y = -0.12;
      const pedMat = new PBRMaterial('llStagePedMat', scene);
      pedMat.albedoColor = new Color3(0.12, 0.18, 0.32);
      pedMat.metallic = 0.72;
      pedMat.roughness = 0.28;
      ped.material = pedMat;
      ped.receiveShadows = true;
      pedestalMatRef.current = pedMat;

      const legend = new LittleLegendView(scene, sg, 'stage_preview', speciesId, new Vector3(0, 0, 0), star);
      legend.teleportTo(0, 0, Math.PI);
      legendRef.current = legend;

      let lastTs = performance.now();
      engine.runRenderLoop(() => {
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;
        cam.alpha += dt * 0.32;
        legend.update(dt);
        scene.render();
      });

      const onResize = () => engine?.resize();
      window.addEventListener('resize', onResize);
      return () => {
        window.removeEventListener('resize', onResize);
        legend.dispose();
        scene.dispose();
        engine?.dispose();
        legendRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    const legend = legendRef.current;
    if (legend) {
      legend.setSpecies(speciesId, true, star);
    }
    const pedMat = pedestalMatRef.current;
    if (pedMat) {
      const spec = LITTLE_LEGEND_MAP[speciesId];
      const rCol = Color3.FromHexString(LITTLE_LEGEND_RARITY_META[spec.rarity].color);
      pedMat.emissiveColor = rCol.scale(0.18);
    }
  }, [speciesId, star]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height,
        display: 'block',
        cursor: 'grab',
        outline: 'none',
      }}
      onClick={() => legendRef.current?.triggerEmote()}
      title="拖拽 360° 旋转观赏 · 点击触发小小英雄专属动作"
    />
  );
}
