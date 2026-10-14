import { BUILDINGS, WORLD, roadRects } from '../data/campus';
import type { LotDef, Rect } from '../types';
import { mulberry32 } from './occupancy';

/** Deterministic tree positions that avoid roads, lots, buildings and the central quad. */
export function treePositions(lots: LotDef[], max = 190): [number, number, number][] {
  const rng = mulberry32(99);
  const roads = roadRects(lots).map(([x1, x2, z1, z2]) => ({ x1, x2, z1, z2 }));
  const m = 6;
  const inside = (x: number, z: number, r: Rect) =>
    x > r.x1 - m && x < r.x2 + m && z > r.z1 - m && z < r.z2 + m;
  const ok = (x: number, z: number) =>
    !roads.some((r) => inside(x, z, r)) &&
    !lots.some((l) => inside(x, z, l)) &&
    !BUILDINGS.some((b) => inside(x, z, b)) &&
    !(x > -40 && x < 36 && z > -36 && z < 8) &&
    Math.abs(z + 18) >= 6 &&
    Math.abs(x + 1) >= 6;
  const pos: [number, number, number][] = [];
  for (let t = 0; t < 2500 && pos.length < max; t++) {
    const x = WORLD.x1 + 8 + rng() * (WORLD.x2 - WORLD.x1 - 16);
    const z = WORLD.z1 + 8 + rng() * (WORLD.z2 - WORLD.z1 - 16);
    if (ok(x, z)) pos.push([x, z, 0.7 + rng() * 0.6]);
  }
  return pos;
}

export const WALKWAYS: [number, number, number, number][] = [
  [-34, 30, -30, 2],
  [-164, 164, -21, -15],
  [-4, 2, -104, 104],
  [10, 30, -60, -54],
  [-56, -34, -14, -8],
];
