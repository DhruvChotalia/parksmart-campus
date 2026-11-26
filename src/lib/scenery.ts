import { BUILDINGS, WORLD, footprints, roadRects } from '../data/campus';
import type { LotDef, Rect } from '../types';
import { mulberry32 } from './occupancy';

const S = 0.45;
const P = (x1: number, x2: number, y1: number, y2: number): [number, number, number, number] => [
  (x1 - 615) * S,
  (x2 - 615) * S,
  (y1 - 490) * S,
  (y2 - 490) * S,
];

/**
 * Footpaths, in the same PDF-pixel coordinates as src/data/campus.ts. The first entry is the
 * courtyard between Buildings B, C, D and K (drawn as a plaza); the rest are paths.
 */
export const WALKWAYS: [number, number, number, number][] = [
  P(556, 598, 648, 700), // central courtyard
  P(393, 402, 340, 812), // Au Large Blvd east sidewalk
  P(560, 568, 470, 525), // P3 / P4 down to Buildings B and D
  P(740, 760, 728, 736), // Building K to P10
  P(392, 1110, 800, 808), // Finch Ave E north sidewalk
  P(665, 860, 600, 608), // Building D past H to the Residence
];

/** Deterministic tree positions that avoid roads, paths, lots and buildings. */
export function treePositions(lots: LotDef[], max = 190): [number, number, number][] {
  const rng = mulberry32(99);
  const toRect = ([x1, x2, z1, z2]: [number, number, number, number]) => ({ x1, x2, z1, z2 });
  const roads = roadRects(lots).map(toRect);
  const paths = WALKWAYS.map(toRect);
  const m = 6;
  const inside = (x: number, z: number, r: Rect) =>
    x > r.x1 - m && x < r.x2 + m && z > r.z1 - m && z < r.z2 + m;
  const ok = (x: number, z: number) =>
    !roads.some((r) => inside(x, z, r)) &&
    !paths.some((r) => inside(x, z, r)) &&
    !lots.some((l) => inside(x, z, l)) &&
    !BUILDINGS.flatMap(footprints).some((b) => inside(x, z, b));
  const pos: [number, number, number][] = [];
  for (let t = 0; t < 2500 && pos.length < max; t++) {
    const x = WORLD.x1 + 8 + rng() * (WORLD.x2 - WORLD.x1 - 16);
    const z = WORLD.z1 + 8 + rng() * (WORLD.z2 - WORLD.z1 - 16);
    if (ok(x, z)) pos.push([x, z, 0.7 + rng() * 0.6]);
  }
  return pos;
}
