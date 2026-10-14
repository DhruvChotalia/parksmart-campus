import { PERMIT_LABEL } from '../data/campus';
import type { Building, Lot, LotInfo, Profile, Status } from '../types';
import { ACC_FACTOR, occupancyAt } from './occupancy';
import { lotToBuilding } from './pathfinding';

export function isEligible(lot: Lot, p: Profile): boolean {
  if (lot.permits.includes(p.permit)) return true;
  if (p.permit === 'staff' && lot.permits.includes('student')) return true; // staff may use student lots
  if (p.accessible && lot.permits.includes('accessible')) return true;
  return false;
}

export function ineligibleReason(lot: Lot): string {
  const req = lot.permits
    .filter((x) => x !== 'accessible')
    .map((x) => PERMIT_LABEL[x])
    .join(' or ');
  return `Needs ${req}${lot.permits.includes('accessible') ? ' or accessible' : ''} permit`;
}

export function lotInfo(lot: Lot, occ: Uint8Array | undefined, p: Profile): LotInfo {
  let free = 0;
  let freeAcc = 0;
  let freeEv = 0;
  for (let i = 0; i < lot.cap; i++) {
    if (occ && occ[i]) continue;
    const t = lot.stalls[i].type;
    if (t === 'acc') freeAcc++;
    else {
      free++;
      if (t === 'ev') freeEv++;
    }
  }
  const relFree = p.accessible ? freeAcc : free;
  const relCap = p.accessible ? lot.capAcc : lot.cap - lot.capAcc;
  let st: Status;
  if (lot.closed) st = 'cl';
  else if (relFree === 0) st = 'fu';
  else if (p.accessible ? relFree <= 2 : relFree <= Math.max(5, relCap * 0.1)) st = 'li';
  else st = 'av';
  return { free, freeAcc, freeEv, relFree, relCap, st, eligible: isEligible(lot, p) };
}

export interface Ranked {
  lot: Lot;
  info: LotInfo;
  walk: number | null;
  metres: number | null;
  score: number;
}

/**
 * Destination-first ranking: walking minutes, plus a penalty for lots that are nearly full
 * (you might not get a space by the time you arrive), minus a small bonus for plenty of space.
 */
export function rankLots(
  lots: Lot[],
  occ: Record<string, Uint8Array>,
  p: Profile,
  dest: Building | null,
): Ranked[] {
  return lots.map((lot) => {
    const info = lotInfo(lot, occ[lot.id], p);
    const r = dest ? lotToBuilding(lot, dest) : null;
    const walk = r ? r.minutes : null;
    const score = (walk ?? 0) + (info.st === 'li' ? 4 : 0) - Math.min(info.relFree, 40) / 20;
    return { lot, info, walk, metres: r ? Math.round(r.metres / 10) * 10 : null, score };
  });
}

export const usable = (r: Ranked) => r.info.eligible && !r.lot.closed && r.info.st !== 'fu';

export function bestLot(lots: Lot[], occ: Record<string, Uint8Array>, p: Profile, dest: Building | null) {
  return rankLots(lots, occ, p, dest)
    .filter(usable)
    .sort((a, b) => a.score - b.score)[0];
}

/** When will this lot typically run out of space for this profile? */
export function forecastFull(lot: Lot, minute: number, p: Profile): number | null {
  if (lot.closed) return null;
  const cap = p.accessible ? lot.capAcc : lot.cap - lot.capAcc;
  for (let t = 5; t <= 180; t += 5) {
    const f = occupancyAt(lot, minute + t) * (p.accessible ? ACC_FACTOR : 1);
    if (cap * (1 - f) < (p.accessible ? 1 : Math.max(3, cap * 0.03))) return minute + t;
  }
  return null;
}
