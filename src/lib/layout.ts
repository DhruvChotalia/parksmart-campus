import type { Lot, LotDef, Stall } from '../types';

export const STALL_W = 2.6;
export const STALL_D = 5.2;
const AISLE = 6.5;

/**
 * Generates a realistic stall layout for a rectangular lot: double-loaded aisles along the
 * long side, accessible stalls on the row nearest the campus core, EV stalls at the far end.
 * Deterministic: the same rectangle always yields the same stall indexes, so the database
 * occupancy string (one char per stall) lines up on every client and in the simulator.
 */
export function buildLot(def: LotDef): Lot {
  const w = def.x2 - def.x1;
  const d = def.z2 - def.z1;
  const horiz = w >= d;
  const long = horiz ? w : d;
  const short = horiz ? d : w;
  const per = Math.max(1, Math.floor((long - 12) / STALL_W));

  const rowCentres: number[] = [];
  let pos = 0;
  while (pos + AISLE + STALL_D <= short - 1) {
    pos += AISLE;
    rowCentres.push(pos + STALL_D / 2);
    pos += STALL_D;
    if (pos + STALL_D <= short - 1) {
      rowCentres.push(pos + STALL_D / 2);
      pos += STALL_D;
    }
  }
  const off = (long - per * STALL_W) / 2;
  const stalls: Stall[] = [];
  rowCentres.forEach((rc, row) => {
    for (let i = 0; i < per; i++) {
      const a = off + STALL_W / 2 + i * STALL_W;
      stalls.push({
        idx: stalls.length,
        x: horiz ? def.x1 + a : def.x1 + rc,
        z: horiz ? def.z1 + rc : def.z1 + a,
        row,
        num: i + 1,
        type: 'reg',
      });
    }
  });

  if (stalls.length) {
    // Row closest to the campus centre (origin) gets the accessible stalls.
    let coreRow = 0;
    let best = Infinity;
    for (let r = 0; r < rowCentres.length; r++) {
      const s = stalls[r * per];
      const dist = horiz ? Math.abs(s.z) : Math.abs(s.x);
      if (dist < best) {
        best = dist;
        coreRow = r;
      }
    }
    const row = stalls.slice(coreRow * per, coreRow * per + per);
    const first = row[0];
    const last = row[row.length - 1];
    const startNearCore = horiz ? Math.abs(first.x) < Math.abs(last.x) : Math.abs(first.z) < Math.abs(last.z);
    const ordered = startNearCore ? row : [...row].reverse();
    for (let i = 0; i < def.acc && i < ordered.length; i++) ordered[i].type = 'acc';
    for (let i = 0; i < def.ev; i++) {
      const s = ordered[ordered.length - 1 - i];
      if (s && s.type === 'reg') s.type = 'ev';
    }
  }

  return {
    ...def,
    horiz,
    rows: rowCentres.length,
    per,
    stalls,
    cx: (def.x1 + def.x2) / 2,
    cz: (def.z1 + def.z2) / 2,
    cap: stalls.length,
    capAcc: stalls.filter((s) => s.type === 'acc').length,
    capEv: stalls.filter((s) => s.type === 'ev').length,
  };
}

export const stallLabel = (lot: Lot, s: Stall) => `${lot.id}${s.row + 1}-${s.num}`;
