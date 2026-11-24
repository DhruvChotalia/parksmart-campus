import { describe, expect, it } from 'vitest';
import { BUILDINGS, LOT_DEFS } from '../src/data/campus';
import { compass, entranceAt, lotEntrance, sideOf, stallSteps, walkingSteps } from '../src/lib/directions';
import { buildLot } from '../src/lib/layout';
import { lotToBuilding } from '../src/lib/pathfinding';

const lots = LOT_DEFS.map(buildLot);
const L = Object.fromEntries(lots.map((l) => [l.id, l]));
const B = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

describe('list-view directions', () => {
  it('names compass headings (x = east, z = south)', () => {
    expect(compass(0)).toBe('north');
    expect(compass(90)).toBe('east');
    expect(compass(-90)).toBe('west');
    expect(compass(180)).toBe('south');
  });

  it('finds the side of a rectangle a point is on', () => {
    const r = { x1: 0, x2: 10, z1: 0, z2: 10 };
    expect(sideOf([5, -1], r)).toBe('north');
    expect(sideOf([11, 5], r)).toBe('east');
    expect(sideOf([5, 10], r)).toBe('south');
  });

  it('turns every lot → building route into steps that start, end and add up', () => {
    for (const lot of lots)
      for (const b of BUILDINGS) {
        const r = lotToBuilding(lot, b);
        if (!r) continue;
        const steps = walkingSteps(r.pts, { name: b.name, rect: b, id: b.id });
        expect(steps[0].icon).toBe('start');
        expect(steps[steps.length - 1].text).toBe(`Arrive at ${b.name}`);
        const total = steps.reduce((n, s) => n + s.metres, 0);
        expect(Math.abs(total - r.metres)).toBeLessThan(1);
      }
  });

  it('calls out corner arrivals instead of guessing a side', () => {
    const r = { x1: 0, x2: 10, z1: 0, z2: 10 };
    expect(entranceAt([10, 0], r)).toBe('North-east corner');
    expect(entranceAt([5, 10], r)).toBe('South side entrance');
  });

  it('describes lot entrances from the driveway position', () => {
    expect(lotEntrance(L.B)).toBe('west'); // driveway x 176–184, lot starts at x 184
    for (const lot of lots) expect(['north', 'south', 'east', 'west']).toContain(lotEntrance(lot));
  });

  it('gives row and stall numbers that match the stall label', () => {
    const s = L.A.stalls[L.A.per + 3];
    const steps = stallSteps(L.A, s);
    expect(steps[1].text).toBe(`Go to row 2 of ${L.A.rows}`);
    expect(steps[2].text).toBe(`Stall 4 of ${L.A.per}`);
    expect(B.lib).toBeDefined();
  });
});
