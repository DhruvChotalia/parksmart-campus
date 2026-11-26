import { BUILDINGS, METRES_PER_UNIT } from '../data/campus';
import type { Building, Lot, Point, Rect, Stall } from '../types';
import { rectDist } from './pathfinding';

/**
 * Text directions for the list-only prototype. The map conditions show the same A* route as a
 * line; here it is turned into numbered steps so the list condition gets equivalent information
 * without a map. Scene axes: x = east, z = south.
 */

export interface Step {
  /** Short instruction, e.g. "Turn right". */
  text: string;
  /** Secondary line, e.g. "120 m · past Student Centre". */
  detail: string;
  metres: number;
  icon: 'start' | 'straight' | 'left' | 'right' | 'slight-left' | 'slight-right' | 'arrive';
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Heading in degrees clockwise from north. */
const heading = (a: Point, b: Point) => (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;
export const compass = (deg: number) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/** Which side of a rectangle a point sits on (or nearest to). */
export function sideOf(p: Point, r: Rect): 'north' | 'south' | 'east' | 'west' {
  const d = {
    north: Math.abs(p[1] - r.z1),
    south: Math.abs(p[1] - r.z2),
    west: Math.abs(p[0] - r.x1),
    east: Math.abs(p[0] - r.x2),
  };
  return (Object.keys(d) as (keyof typeof d)[]).reduce((a, b) => (d[b] < d[a] ? b : a));
}

const round10 = (m: number) => Math.max(10, Math.round(m / 10) * 10);

function landmark(p: Point, exclude?: string): string | null {
  let best: Building | null = null;
  let bd = 14;
  for (const b of BUILDINGS) {
    if (b.id === exclude) continue;
    const d = rectDist(p[0], p[1], b);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best ? best.name : null;
}

/** Turn a walking polyline into steps. Very short legs (< 8 m) are merged into the next one. */
export function walkingSteps(pts: Point[], target: { name: string; rect?: Rect; id?: string }): Step[] {
  const legs: { a: Point; b: Point; m: number }[] = [];
  for (let i = 1; i < pts.length; i++) {
    const m = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * METRES_PER_UNIT;
    if (m < 0.5) continue;
    const prev = legs[legs.length - 1];
    if (prev && prev.m < 8) {
      prev.b = pts[i];
      prev.m += m;
    } else legs.push({ a: pts[i - 1], b: pts[i], m });
  }
  const steps: Step[] = [];
  legs.forEach((leg, i) => {
    const h = heading(leg.a, leg.b);
    const near = landmark(leg.b, target.id);
    const detail = `${round10(leg.m)} m${near ? ` · toward ${near}` : ''}`;
    if (i === 0) {
      steps.push({ text: `Head ${compass(h)}`, detail, metres: leg.m, icon: 'start' });
      return;
    }
    const prev = legs[i - 1];
    let delta = h - heading(prev.a, prev.b);
    delta = ((delta + 540) % 360) - 180;
    const abs = Math.abs(delta);
    const dir = delta > 0 ? 'right' : 'left';
    if (abs < 25) {
      // Merge straight-on continuations into the previous step.
      const last = steps[steps.length - 1];
      last.metres += leg.m;
      last.detail = `${round10(last.metres)} m${near ? ` · toward ${near}` : ''}`;
      return;
    }
    steps.push({
      text: abs < 60 ? `Bear ${dir}` : `Turn ${dir}`,
      detail,
      metres: leg.m,
      icon: abs < 60 ? (dir === 'left' ? 'slight-left' : 'slight-right') : dir,
    });
  });
  const end = pts[pts.length - 1];
  steps.push({
    text: `Arrive at ${target.name}`,
    detail: target.rect ? entranceAt(end, target.rect) : 'You are there',
    metres: 0,
    icon: 'arrive',
  });
  return steps;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "North side entrance", or "North-east corner" when the route ends at a corner. */
export function entranceAt(p: Point, r: Rect): string {
  const near = (a: number, b: number) => Math.abs(a - b) < 1.5;
  const ns = near(p[1], r.z1) ? 'north' : near(p[1], r.z2) ? 'south' : null;
  const ew = near(p[0], r.x1) ? 'west' : near(p[0], r.x2) ? 'east' : null;
  if (ns && ew) return `${cap(ns)}-${ew} corner`;
  return `${cap(sideOf(p, r))} side entrance`;
}

/** Where the lot's driveway meets the ring road, as a side of the lot. */
export function lotEntrance(lot: Lot): string {
  const [x1, x2, z1, z2] = lot.drive;
  return sideOf([(x1 + x2) / 2, (z1 + z2) / 2], lot);
}

/** How to find a stall once inside the lot (rows and stall numbers as painted, see layout.ts). */
export function stallSteps(lot: Lot, s: Stall): Step[] {
  const rowFrom = lot.horiz ? 'north' : 'west';
  const numFrom = lot.horiz ? 'west' : 'north';
  const type =
    s.type === 'acc' ? 'Accessible stall' : s.type === 'ev' ? 'EV charging stall' : 'Regular stall';
  return [
    {
      text: `Enter ${lot.name} from the ${lotEntrance(lot)} side`,
      detail: 'Driveway off the campus ring road',
      metres: 0,
      icon: 'start',
    },
    {
      text: `Go to row ${s.row + 1} of ${lot.rows}`,
      detail: `Rows are numbered from the ${rowFrom} edge`,
      metres: 0,
      icon: 'straight',
    },
    {
      text: `Stall ${s.num} of ${lot.per}`,
      detail: `${type} · numbered from the ${numFrom} end`,
      metres: 0,
      icon: 'arrive',
    },
  ];
}
