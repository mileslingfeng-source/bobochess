import { DynamicTexture, Scene, Texture } from '@babylonjs/core';

/**
 * Generates hand-painted stylized textures procedurally on offscreen canvases
 * so the arena matches the rich painted aesthetic of TFT / 《金铲铲之战》
 * without flat untextured polygons.
 */
export function createArenaFloorTexture(scene: Scene): DynamicTexture {
  const size = 1024;
  const tex = new DynamicTexture('arenaFloorTex', size, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  // Base stylized painted stone-and-frost-meadow gradient
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.55);
  grad.addColorStop(0, '#36586b');
  grad.addColorStop(0.55, '#274354');
  grad.addColorStop(0.85, '#1d3140');
  grad.addColorStop(1, '#14222d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Hand-painted brushstroke blotches for organic painterly feel
  const palette = ['rgba(86, 140, 165, 0.14)', 'rgba(28, 49, 64, 0.22)', 'rgba(122, 180, 200, 0.08)', 'rgba(42, 82, 74, 0.12)'];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 44;
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rand() * 0.45), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized carved stone ring border around the arena center
  ctx.strokeStyle = 'rgba(218, 185, 118, 0.28)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(110, 210, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.425, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle stone tile cracks
  ctx.strokeStyle = 'rgba(10, 18, 26, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 48; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rand() - 0.5) * 45;
      y += (rand() - 0.5) * 45;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  tex.update();
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

export function createHexTileTexture(scene: Scene, isPlayerSide: boolean): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(`hexTileTex_${isPlayerSide ? 'p' : 'e'}`, size, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.5);
  if (isPlayerSide) {
    grad.addColorStop(0, '#2a4a63');
    grad.addColorStop(0.75, '#1c3347');
    grad.addColorStop(1, '#122230');
  } else {
    grad.addColorStop(0, '#323754');
    grad.addColorStop(0.75, '#21253d');
    grad.addColorStop(1, '#15182b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp carved hex inlay border
  ctx.strokeStyle = isPlayerSide ? 'rgba(130, 215, 255, 0.52)' : 'rgba(185, 145, 255, 0.38)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + Math.cos(angle) * (size * 0.44);
    const py = cy + Math.sin(angle) * (size * 0.44);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Inner filigree accent
  ctx.strokeStyle = isPlayerSide ? 'rgba(235, 200, 120, 0.24)' : 'rgba(220, 140, 175, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + Math.cos(angle) * (size * 0.36);
    const py = cy + Math.sin(angle) * (size * 0.36);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  tex.update();
  tex.anisotropicFilteringLevel = 4;
  return tex;
}

export function createSoftParticleTexture(scene: Scene): DynamicTexture {
  const size = 128;
  const tex = new DynamicTexture('softParticleTex', size, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(195, 240, 255, 0.85)');
  grad.addColorStop(0.7, 'rgba(95, 195, 255, 0.28)');
  grad.addColorStop(1, 'rgba(60, 160, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  tex.hasAlpha = true;
  tex.update();
  return tex;
}

export function createRuneRingTexture(scene: Scene, colorHex: string): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(`runeRing_${colorHex}`, size, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 8;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  tex.hasAlpha = true;
  tex.update();
  return tex;
}

export function createSkyGradientTexture(scene: Scene): Texture {
  const tex = new DynamicTexture('skyGradientTex', { width: 64, height: 512 }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#071124');
  grad.addColorStop(0.28, '#102542');
  grad.addColorStop(0.52, '#1b3f63');
  grad.addColorStop(0.72, '#2d5c78');
  grad.addColorStop(0.88, '#1a3348');
  grad.addColorStop(1.0, '#09121d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);
  tex.update();
  return tex;
}
