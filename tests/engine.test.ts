import { describe, expect, it } from 'vitest';
import { BUILDINGS, LOT_DEFS } from '../src/data/campus';
import { buildLot } from '../src/lib/layout';
import { decodeOcc, encodeOcc, mulberry32, occupancyAt, seedLot, stepLot } from '../src/lib/occupancy';
import { lotToBuilding, rectDist, routeTo } from '../src/lib/pathfinding';
import { bestLot, forecastFull, isEligible, lotInfo, rankLots } from '../src/lib/ranking';
import { fmtTime } from '../src/lib/time';

const lots = LOT_DEFS.map(buildLot);
const L = Object.fromEntries(lots.map((l) => [l.id, l]));
const B = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
const student = { permit: 'student' as const, accessible: false };

describe('stall layout', () => {
  it('is deterministic and keeps every stall inside its lot', () => {
    for (const def of LOT_DEFS) {
      const a = buildLot(def);
      const b = buildLot(def);
      expect(a.cap).toBe(b.cap);
      expect(a.cap).toBeGreaterThan(20);
      for (const s of a.stalls) {
        expect(s.x).toBeGreaterThan(def.x1);
        expect(s.x).toBeLessThan(def.x2);
        expect(s.z).toBeGreaterThan(def.z1);
        expect(s.z).toBeLessThan(def.z2);
      }
    }
  });
  it('creates the requested accessible and EV stalls', () => {
    expect(L.F.capAcc).toBe(12);
    expect(L.A.capEv).toBe(4);
  });
});

describe('occupancy model', () => {
  it('stays between 0 and 1 all day and peaks mid-morning', () => {
    for (let m = 0; m < 1440; m += 15) {
      const f = occupancyAt(L.B, m);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
    expect(occupancyAt(L.B, 620)).toBeGreaterThan(occupancyAt(L.B, 420));
  });
  it('closed lots are empty', () => {
    expect(occupancyAt(L.G, 600)).toBe(0);
  });
  it('round-trips the occupancy string', () => {
    const occ = seedLot(L.A, 600, mulberry32(1));
    expect(decodeOcc(encodeOcc(occ), L.A.cap)).toEqual(occ);
  });
  it('never moves a protected (saved) car', () => {
    const rng = mulberry32(3);
    const occ = seedLot(L.B, 600, rng, 5);
    for (let t = 0; t < 400; t++) stepLot(L.B, occ, 600 + t * 2, rng, 5);
    expect(occ[5]).toBe(1);
  });
});

describe('walking routes', () => {
  it('finds a route that never passes through a building', () => {
    const r = lotToBuilding(L.E, B.lib)!;
    expect(r).not.toBeNull();
    for (let k = 1; k < r.pts.length - 1; k++) {
      for (const b of BUILDINGS) expect(rectDist(r.pts[k][0], r.pts[k][1], b)).toBeGreaterThan(0);
    }
    expect(r.minutes).toBeGreaterThan(1);
  });
  it('nearby lots are faster than far lots', () => {
    expect(lotToBuilding(L.F, B.aca)!.minutes).toBeLessThan(lotToBuilding(L.D, B.aca)!.minutes);
  });
  it('routes from any stall to any building', () => {
    const s = L.A.stalls[0];
    expect(routeTo(s.x, s.z, B.res)).not.toBeNull();
  });
});

describe('ranking and permits', () => {
  const occ = Object.fromEntries(lots.map((l) => [l.id, new Uint8Array(l.cap)]));
  it('applies permit rules', () => {
    expect(isEligible(L.C, student)).toBe(false);
    expect(isEligible(L.A, { permit: 'staff', accessible: false })).toBe(true);
    expect(isEligible(L.F, { permit: 'student', accessible: true })).toBe(true);
    expect(isEligible(L.D, { permit: 'visitor', accessible: false })).toBe(true);
  });
  it('never recommends a closed or ineligible lot', () => {
    const best = bestLot(lots, occ, student, B.aca)!;
    expect(best.lot.closed).toBe(false);
    expect(best.info.eligible).toBe(true);
  });
  it('marks a full lot as Full and skips it', () => {
    const full = { ...occ, B: new Uint8Array(L.B.cap).fill(1) };
    expect(lotInfo(L.B, full.B, student).st).toBe('fu');
    expect(bestLot(lots, full, student, B.aca)!.lot.id).not.toBe('B');
  });
  it('ranks by walking time for an empty campus', () => {
    const r = rankLots(lots, occ, student, B.eng).filter((x) => x.info.eligible && !x.lot.closed);
    const sorted = [...r].sort((a, b) => a.score - b.score);
    expect(sorted[0].walk!).toBeLessThanOrEqual(sorted[sorted.length - 1].walk!);
  });
  it('forecasts when a busy lot fills', () => {
    expect(forecastFull(L.A, 480, student)).not.toBeNull();
  });
});

describe('time formatting', () => {
  it('formats minutes as clock time', () => {
    expect(fmtTime(525)).toBe('8:45 AM');
    expect(fmtTime(780)).toBe('1:00 PM');
    expect(fmtTime(0)).toBe('12:00 AM');
  });
});
