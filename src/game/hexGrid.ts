import type { HexCoord } from './types';

/**
 * Authentic TFT / 《金铲铲之战》 7 columns x 8 rows pointy-top hex board.
 * Rows 0..3: Enemy side (top)
 * Rows 4..7: Player side (bottom)
 */
export const BOARD_COLS = 7;
export const BOARD_ROWS = 8;
export const PLAYER_ROW_START = 4;

export const HEX_RADIUS = 1.05; // outer radius of each hex cell
export const HEX_GAP = 0.06; // subtle glowing bevel gap between hexes
export const BENCH_SLOTS = 9;

const SQRT3 = Math.sqrt(3);

export function hexKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function isValidHex(col: number, row: number): boolean {
  return col >= 0 && col < BOARD_COLS && row >= 0 && row < BOARD_ROWS;
}

export function isPlayerHex(row: number): boolean {
  return row >= PLAYER_ROW_START && row < BOARD_ROWS;
}

/**
 * Convert odd-r offset hex coordinates (col, row) to 3D world space (x, z),
 * centered around (0, 0).
 * Row 0 is at +Z (far/top of screen), Row 7 is at -Z (near/bottom of screen)
 * when camera looks from -Z toward +Z.
 */
export function hexToWorld(col: number, row: number): { x: number; z: number } {
  const effectiveR = HEX_RADIUS + HEX_GAP * 0.5;
  const horizSpacing = SQRT3 * effectiveR;
  const vertSpacing = 1.5 * effectiveR;

  const totalWidth = (BOARD_COLS - 0.5) * horizSpacing;
  const totalHeight = (BOARD_ROWS - 1) * vertSpacing;

  const oddOffset = (row & 1) === 1 ? horizSpacing * 0.5 : 0;
  const x = col * horizSpacing + oddOffset - totalWidth * 0.5 + horizSpacing * 0.25;
  // Row 0 = far side (+Z), Row 7 = near side (-Z)
  const z = totalHeight * 0.5 - row * vertSpacing;
  return { x, z };
}

/**
 * Find the closest hex cell to a world (x, z) point if within threshold.
 */
export function worldToNearestHex(x: number, z: number, maxDist = HEX_RADIUS * 1.15): HexCoord | null {
  let best: HexCoord | null = null;
  let bestDistSq = maxDist * maxDist;

  for (let row = 0; row < BOARD_ROWS; row++) {
    for (let col = 0; col < BOARD_COLS; col++) {
      const pos = hexToWorld(col, row);
      const dx = x - pos.x;
      const dz = z - pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = { col, row };
      }
    }
  }
  return best;
}

/**
 * Odd-r offset -> Cube coordinates for exact hex distance.
 */
function offsetToCube(col: number, row: number): { x: number; y: number; z: number } {
  const x = col - ((row - (row & 1)) >> 1);
  const z = row;
  const y = -x - z;
  return { x, y, z };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const ca = offsetToCube(a.col, a.row);
  const cb = offsetToCube(b.col, b.row);
  return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z));
}

export function getHexNeighbors(hex: HexCoord): HexCoord[] {
  const evenRowDirs = [
    [+1, 0],
    [0, -1],
    [-1, -1],
    [-1, 0],
    [-1, +1],
    [0, +1],
  ];
  const oddRowDirs = [
    [+1, 0],
    [+1, -1],
    [0, -1],
    [-1, 0],
    [0, +1],
    [+1, +1],
  ];
  const dirs = (hex.row & 1) === 1 ? oddRowDirs : evenRowDirs;
  const result: HexCoord[] = [];
  for (const [dc, dr] of dirs) {
    const nc = hex.col + dc;
    const nr = hex.row + dr;
    if (isValidHex(nc, nr)) {
      result.push({ col: nc, row: nr });
    }
  }
  return result;
}

/**
 * Bench slot world positions along the bottom of the player's board.
 */
export function getBenchSlotWorld(index: number): { x: number; z: number } {
  const slotSpacing = 1.52;
  const totalWidth = (BENCH_SLOTS - 1) * slotSpacing;
  const x = index * slotSpacing - totalWidth * 0.5;
  // Clean visual & interactive gap from Board Row 7 (bottom edge -6.72) so tall bench heroes never overlap Row 7!
  const z = -8.7;
  return { x, z };
}

/**
 * Mirrored opponent bench slot world positions along the far/top edge of the board during PvP!
 */
export function getEnemyBenchSlotWorld(index: number): { x: number; z: number } {
  const slotSpacing = 1.52;
  const totalWidth = (BENCH_SLOTS - 1) * slotSpacing;
  // Mirror left-to-right opposite the player's bench (slot 0 on opponent's left = our right!)
  const mirroredIdx = BENCH_SLOTS - 1 - Math.max(0, Math.min(BENCH_SLOTS - 1, index));
  const x = mirroredIdx * slotSpacing - totalWidth * 0.5;
  const z = 8.7;
  return { x, z };
}

export function worldToNearestBenchSlot(x: number, z: number, maxDist = 1.25): number | null {
  let bestSlot: number | null = null;
  let bestDistSq = maxDist * maxDist;
  for (let i = 0; i < BENCH_SLOTS; i++) {
    const pos = getBenchSlotWorld(i);
    const dx = x - pos.x;
    const dz = z - pos.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestSlot = i;
    }
  }
  return bestSlot;
}
