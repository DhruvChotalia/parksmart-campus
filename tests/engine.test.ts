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
      expect(a.cap).toBeGreaterThan(10); // short-term lots P2 and P10 are small
      for (const s of a.stalls) {
        expect(s.x).toBeGreaterThan(def.x1);
        expect(s.x).toBeLessThan(def.x2);
        expect(s.z).toBeGreaterThan(def.z1);
        expect(s.z).toBeLessThan(def.z2);
      }
    }
  });
  it('creates the requested accessible and EV stalls', () => {
    expect(L.P3.capAcc).toBe(6);
    expect(L.P9.capEv).toBe(10);
    expect(L.P2.capEv).toBe(10); // more chargers than one row: spills onto the next row
  });
});

describe('occupancy model', () => {
  it('stays between 0 and 1 all day and peaks mid-morning', () => {
    for (let m = 0; m < 1440; m += 15) {
      const f = occupancyAt(L.P4, m);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
    expect(occupancyAt(L.P4, 620)).toBeGreaterThan(occupancyAt(L.P4, 420));
  });
  it('closed lots are empty', () => {
    expect(occupancyAt(L.P7, 600)).toBe(0);
  });
  it('round-trips the occupancy string', () => {
    const occ = seedLot(L.P1, 600, mulberry32(1));
    expect(decodeOcc(encodeOcc(occ), L.P1.cap)).toEqual(occ);
  });
  it('never moves a protected (saved) car', () => {
    const rng = mulberry32(3);
    const occ = seedLot(L.P4, 600, rng, 5);
    for (let t = 0; t < 400; t++) stepLot(L.P4, occ, 600 + t * 2, rng, 5);
    expect(occ[5]).toBe(1);
  });
});

describe('walking routes', () => {
  it('finds a route that never passes through a building', () => {
    const r = lotToBuilding(L.P6, B.lib)!;
    expect(r).not.toBeNull();
    for (let k = 1; k < r.pts.length - 1; k++) {
      for (const b of BUILDINGS) expect(rectDist(r.pts[k][0], r.pts[k][1], b)).toBeGreaterThan(0);
    }
    expect(r.minutes).toBeGreaterThan(1);
  });
  it('nearby lots are faster than far lots', () => {
    expect(lotToBuilding(L.P4, B.d)!.minutes).toBeLessThan(lotToBuilding(L.P8, B.d)!.minutes);
  });
  it('routes from any stall to any building', () => {
    const s = L.P1.stalls[0];
    expect(routeTo(s.x, s.z, B.res)).not.toBeNull();
  });
});

describe('ranking and permits', () => {
  const occ = Object.fromEntries(lots.map((l) => [l.id, new Uint8Array(l.cap)]));
  it('applies permit rules', () => {
    expect(isEligible(L.P10, student)).toBe(false); // short-term: permits not valid
    expect(isEligible(L.P6, student)).toBe(false);
    expect(isEligible(L.P1, { permit: 'staff', accessible: false })).toBe(true);
    expect(isEligible(L.P10, { permit: 'student', accessible: true })).toBe(true);
    expect(isEligible(L.P2, { permit: 'visitor', accessible: false })).toBe(true);
  });
  it('never recommends a closed or ineligible lot', () => {
    const best = bestLot(lots, occ, student, B.d)!;
    expect(best.lot.closed).toBe(false);
    expect(best.info.eligible).toBe(true);
  });
  it('marks a full lot as Full and skips it', () => {
    const top = bestLot(lots, occ, student, B.d)!.lot;
    const full = { ...occ, [top.id]: new Uint8Array(top.cap).fill(1) };
    expect(lotInfo(top, full[top.id], student).st).toBe('fu');
    expect(bestLot(lots, full, student, B.d)!.lot.id).not.toBe(top.id);
  });
  it('ranks by walking time for an empty campus', () => {
    const r = rankLots(lots, occ, student, B.k).filter((x) => x.info.eligible && !x.lot.closed);
    const sorted = [...r].sort((a, b) => a.score - b.score);
    expect(sorted[0].walk!).toBeLessThanOrEqual(sorted[sorted.length - 1].walk!);
  });
  it('forecasts when a busy lot fills', () => {
    expect(forecastFull(L.P4, 480, student)).not.toBeNull();
  });
});

describe('time formatting', () => {
  it('formats minutes as clock time', () => {
    expect(fmtTime(525)).toBe('8:45 AM');
    expect(fmtTime(780)).toBe('1:00 PM');
    expect(fmtTime(0)).toBe('12:00 AM');
  });
});
