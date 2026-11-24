import { BUILDINGS, METRES_PER_UNIT, WALK_SPEED_M_PER_MIN, WORLD, footprints } from '../data/campus';
import type { Building, Lot, Point, Rect } from '../types';

/**
 * Walking routes: A* over a 3-unit grid where building footprints are obstacles,
 * followed by string-pulling (line-of-sight smoothing) so routes look like real footpaths.
 */
const CELL = 3;
const GX0 = WORLD.x1;
const GZ0 = WORLD.z1;
const GW = Math.ceil((WORLD.x2 - WORLD.x1) / CELL);
const GH = Math.ceil((WORLD.z2 - WORLD.z1) / CELL);

let blocked: Uint8Array | null = null;
function grid(): Uint8Array {
  if (blocked) return blocked;
  blocked = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = GX0 + (i + 0.5) * CELL;
      const z = GZ0 + (j + 0.5) * CELL;
      for (const b of BUILDINGS.flatMap(footprints))
        if (x > b.x1 - 0.8 && x < b.x2 + 0.8 && z > b.z1 - 0.8 && z < b.z2 + 0.8) {
          blocked[j * GW + i] = 1;
          break;
        }
    }
  return blocked;
}

const clampI = (v: number, max: number) => Math.max(0, Math.min(max - 1, v));
const cellOf = (x: number, z: number): [number, number] => [
  clampI(Math.floor((x - GX0) / CELL), GW),
  clampI(Math.floor((z - GZ0) / CELL), GH),
];
const centre = (i: number, j: number): Point => [GX0 + (i + 0.5) * CELL, GZ0 + (j + 0.5) * CELL];

export function rectDist(x: number, z: number, r: Rect): number {
  const dx = Math.max(r.x1 - x, 0, x - r.x2);
  const dz = Math.max(r.z1 - z, 0, z - r.z2);
  return Math.hypot(dx, dz);
}

function lineOfSight(a: Point, b: Point): boolean {
  const g = grid();
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
  for (let k = 0; k <= n; k++) {
    const t = n ? k / n : 0;
    const [i, j] = cellOf(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    if (g[j * GW + i]) return false;
  }
  return true;
}

class MinHeap {
  private f: number[] = [];
  private k: number[] = [];
  get size() {
    return this.k.length;
  }
  push(key: number, pri: number) {
    this.f.push(pri);
    this.k.push(key);
    let c = this.k.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (this.f[p] <= this.f[c]) break;
      this.swap(p, c);
      c = p;
    }
  }
  pop(): number {
    const top = this.k[0];
    const lf = this.f.pop()!;
    const lk = this.k.pop()!;
    if (this.k.length) {
      this.f[0] = lf;
      this.k[0] = lk;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1;
        const r = l + 1;
        let m = c;
        if (l < this.k.length && this.f[l] < this.f[m]) m = l;
        if (r < this.k.length && this.f[r] < this.f[m]) m = r;
        if (m === c) break;
        this.swap(m, c);
        c = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    [this.f[a], this.f[b]] = [this.f[b], this.f[a]];
    [this.k[a], this.k[b]] = [this.k[b], this.k[a]];
  }
}

export interface WalkRoute {
  pts: Point[];
  /** Length in scene units. */
  len: number;
  metres: number;
  minutes: number;
}

const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/** Shortest walkable route from a point to the nearest entrance side of a building. */
export function routeTo(sx: number, sz: number, bld: Building): WalkRoute | null {
  const g = grid();
  const N = GW * GH;
  const gs = new Float32Array(N).fill(Infinity);
  const par = new Int32Array(N).fill(-1);
  const done = new Uint8Array(N);
  const heap = new MinHeap();
  const [si, sj] = cellOf(sx, sz);
  const s = sj * GW + si;
  gs[s] = 0;
  heap.push(s, 0);
  let goal = -1;
  while (heap.size) {
    const k = heap.pop();
    if (done[k]) continue;
    done[k] = 1;
    const i = k % GW;
    const j = (k / GW) | 0;
    const [x, z] = centre(i, j);
    if (rectDist(x, z, bld) <= 3.2) {
      goal = k;
      break;
    }
    for (const [di, dj, c] of DIRS) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
      const nk = nj * GW + ni;
      if (g[nk] || done[nk]) continue;
      if (di && dj && (g[j * GW + ni] || g[nj * GW + i])) continue; // no corner cutting
      const ng = gs[k] + c * CELL;
      if (ng < gs[nk]) {
        gs[nk] = ng;
        par[nk] = k;
        const [nx, nz] = centre(ni, nj);
        heap.push(nk, ng + rectDist(nx, nz, bld));
      }
    }
  }
  if (goal < 0) return null;
  const raw: Point[] = [];
  for (let k = goal; k >= 0; k = par[k]) raw.push(centre(k % GW, (k / GW) | 0));
  raw.reverse();
  raw[0] = [sx, sz];
  const last = raw[raw.length - 1];
  const door: Point = [
    Math.max(bld.x1, Math.min(bld.x2, last[0])),
    Math.max(bld.z1, Math.min(bld.z2, last[1])),
  ];
  const pts: Point[] = [raw[0]];
  let a = 0;
  while (a < raw.length - 1) {
    let b = raw.length - 1;
    while (b > a + 1 && !lineOfSight(raw[a], raw[b])) b--;
    pts.push(raw[b]);
    a = b;
  }
  pts.push(door);
  let len = 0;
  for (let k = 1; k < pts.length; k++)
    len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  const metres = len * METRES_PER_UNIT;
  return { pts, len, metres, minutes: Math.max(1, Math.ceil(metres / WALK_SPEED_M_PER_MIN)) };
}

/** The point inside the lot closest to the building (where a driver would aim to park). */
export function lotExitToward(lot: Lot, b: Building): Point {
  const bx = (b.x1 + b.x2) / 2;
  const bz = (b.z1 + b.z2) / 2;
  return [Math.max(lot.x1 + 3, Math.min(lot.x2 - 3, bx)), Math.max(lot.z1 + 3, Math.min(lot.z2 - 3, bz))];
}

const cache = new Map<string, WalkRoute | null>();
export function lotToBuilding(lot: Lot, b: Building): WalkRoute | null {
  const key = `${lot.id}:${lot.x1},${lot.z1},${lot.x2},${lot.z2}>${b.id}`;
  if (!cache.has(key)) {
    const [x, z] = lotExitToward(lot, b);
    cache.set(key, routeTo(x, z, b));
  }
  return cache.get(key)!;
}
