import type { Lot, LotDef } from '../types';

const gauss = (h: number, mu: number, sd: number) => Math.exp(-((h - mu) * (h - mu)) / (2 * sd * sd));

/** Accessible stalls fill at roughly this fraction of the lot's general occupancy. */
export const ACC_FACTOR = 0.55;

/**
 * Typical weekday occupancy (0–1) for a lot at a given simulated minute.
 * Morning class peak ~10:15, smaller afternoon and evening-class peaks.
 * Visitor lots peak around lunchtime instead.
 */
export function occupancyAt(lot: Pick<LotDef, 'demand' | 'visitorPeak' | 'closed'>, minute: number): number {
  if (lot.closed) return 0;
  const h = minute / 60;
  let f = lot.visitorPeak
    ? 0.06 +
      lot.demand * (0.55 * gauss(h, 10.5, 1.6) + 0.75 * gauss(h, 13.5, 1.8) + 0.3 * gauss(h, 18.5, 1.3))
    : 0.06 + lot.demand * (0.9 * gauss(h, 10.3, 1.7) + 0.4 * gauss(h, 14, 2.1) + 0.28 * gauss(h, 19, 1.2));
  if (h < 6.5) f *= 0.4;
  return Math.max(0, Math.min(0.995, f));
}

/** Encode / decode the per-stall occupancy string stored in `lots_live.occ`. */
export const encodeOcc = (occ: Uint8Array) => Array.from(occ, (v) => (v ? '1' : '0')).join('');
export function decodeOcc(s: string | null | undefined, cap: number): Uint8Array {
  const out = new Uint8Array(cap);
  if (!s) return out;
  for (let i = 0; i < cap && i < s.length; i++) out[i] = s.charCodeAt(i) === 49 ? 1 : 0;
  return out;
}

export type Rng = () => number;
export function mulberry32(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fill a lot to its typical level for `minute` (used on start-up and time jumps). */
export function seedLot(lot: Lot, minute: number, rng: Rng, keep?: Protected): Uint8Array {
  const occ = new Uint8Array(lot.cap);
  if (lot.closed) return occ;
  const f = occupancyAt(lot, minute);
  lot.stalls.forEach((s, i) => {
    occ[i] = rng() < (s.type === 'acc' ? f * ACC_FACTOR : f) ? 1 : 0;
  });
  if (keep instanceof Set) keep.forEach((k) => k < lot.cap && (occ[k] = 1));
  else if (keep != null && keep < lot.cap) occ[keep] = 1;
  return occ;
}

export type Protected = number | Set<number> | undefined;
const isProtected = (p: Protected, i: number) => (p instanceof Set ? p.has(i) : p === i);

/**
 * One simulation step: nudges occupancy toward the typical level with a few arrivals and
 * departures, plus random churn so the map always feels alive. Returns true if anything changed.
 * Shared by the in-browser demo source and the Node simulator (scripts/simulate.ts).
 */

export function stepLot(lot: Lot, occ: Uint8Array, minute: number, rng: Rng, protect?: Protected): boolean {
  if (lot.closed) {
    let changed = false;
    for (let i = 0; i < occ.length; i++)
      if (occ[i] && !isProtected(protect, i) && rng() < 0.15) (occ[i] = 0), (changed = true);
    return changed;
  }
  const f = occupancyAt(lot, minute);
  let changed = false;
  const pools: [number[], number, number][] = [
    [[], f, 0.45],
    [[], f * ACC_FACTOR, 0.08],
  ];
  lot.stalls.forEach((s, i) => pools[s.type === 'acc' ? 1 : 0][0].push(i));
  for (const [idx, target, churn] of pools) {
    if (!idx.length) continue;
    const want = Math.round(target * idx.length);
    let cur = 0;
    for (const i of idx) cur += occ[i];
    const diff = want - cur;
    const n = diff === 0 ? 0 : Math.min(Math.abs(diff), 1 + Math.floor(Math.abs(diff) / 5));
    for (let c = 0; c < n; c++) changed = flip(occ, idx, diff > 0, rng, protect) || changed;
    if (rng() < churn && cur > 0 && cur < idx.length) {
      changed = flip(occ, idx, false, rng, protect) || changed;
      changed = flip(occ, idx, true, rng, protect) || changed;
    }
  }
  return changed;
}

function flip(occ: Uint8Array, idx: number[], arrive: boolean, rng: Rng, protect?: Protected): boolean {
  const cand = idx.filter((i) => occ[i] === (arrive ? 0 : 1) && !isProtected(protect, i));
  if (!cand.length) return false;
  occ[cand[Math.floor(rng() * cand.length)]] = arrive ? 1 : 0;
  return true;
}
