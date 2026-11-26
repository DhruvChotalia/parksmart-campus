import type { Building, LotDef, Rect } from '../types';

/**
 * Seneca Polytechnic, Newnham Campus (Finch Ave E & Hwy 404), traced from the official campus map
 * (Newnham-Campus-Map-2024-05.pdf). Every shape below is written in that PDF's pixel coordinates
 * ([x1, x2, y1, y2] on the 1240 × 940 page) so it can be checked against the map, then converted
 * to scene units by `px()`. Scene axes: x = east, z = south.
 *
 * Parking rules (Seneca Newnham): a Term/Weekly permit is valid in Lots 1, 3, 4, 5, 7 and the
 * Parking Garage (P9); anyone can pay by phone with Honk in those lots. Lots 2 and 10 are
 * Short-term Parking Zone 3801, pay by Honk only, and permits are not valid there. EV chargers:
 * Parking Garage 10 × Level 2, CITE lot (P10) 2 × Level 2, short-term lot (P2) 8 × Level 2 +
 * 2 × Level 3. In this model 'student' = Term/Weekly permit and 'visitor' = pay by Honk.
 *
 * Assumptions: P6 and P8 are not in the Term/Weekly list, so they are modelled as Faculty/Staff;
 * hours and capacities are approximate. Buildings and lots are axis-aligned rectangles (the
 * diagonal lots P3 and P4 are drawn as their straight-edged core). This file also seeds the
 * Supabase tables (npm run seed).
 */

/** Scene units per PDF pixel. 0.45 × 2.4 m ≈ 1.08 m per pixel, so Don Mills → Hwy 404 ≈ 1.1 km. */
const S = 0.45;
const OX = 615;
const OY = 490;
const px = (x1: number, x2: number, y1: number, y2: number): Rect => ({
  x1: +((x1 - OX) * S).toFixed(2),
  x2: +((x2 - OX) * S).toFixed(2),
  z1: +((y1 - OY) * S).toFixed(2),
  z2: +((y2 - OY) * S).toFixed(2),
});
const pxTuple = (x1: number, x2: number, y1: number, y2: number): [number, number, number, number] => {
  const r = px(x1, x2, y1, y2);
  return [r.x1, r.x2, r.z1, r.z2];
};

export const METRES_PER_UNIT = 2.4;
export const WALK_SPEED_M_PER_MIN = 80;

export const WORLD: Rect = px(60, 1175, 120, 900);

export interface Road {
  name: string | null;
  r: [number, number, number, number];
  /** Draw a dashed centre line (public streets, not service lanes). */
  line: boolean;
}

export const ROADS: Road[] = [
  { name: 'Premier Davis Blvd', r: pxTuple(100, 1066, 310, 332), line: true },
  { name: null, r: pxTuple(1055, 1077, 310, 722), line: false }, // east loop road
  { name: null, r: pxTuple(840, 1077, 700, 722), line: false }, // loop road to P10
  { name: 'Au Large Blvd', r: pxTuple(370, 392, 332, 812), line: true },
  { name: null, r: pxTuple(568, 588, 332, 482), line: false }, // Shipping / Receiving lane
  { name: 'Finch Ave E', r: pxTuple(60, 1175, 812, 848), line: true },
  { name: 'Don Mills Rd', r: pxTuple(65, 100, 120, 812), line: true },
  { name: 'Hwy 404', r: pxTuple(1110, 1165, 120, 812), line: true },
];

const bld = (
  id: string,
  name: string,
  code: string,
  r: [number, number, number, number],
  h: number,
  aliases: string[],
  wings: [number, number, number, number][] = [],
): Building => ({
  id,
  name,
  code,
  ...px(...r),
  h,
  aliases,
  ...(wings.length ? { wings: wings.map((w) => px(...w)) } : {}),
});

/** A building's main rectangle plus any wings, each as a full Building (for drawing and blocking). */
export const footprints = (b: Building): Building[] => [b, ...(b.wings ?? []).map((w) => ({ ...b, ...w }))];

export const BUILDINGS: Building[] = [
  bld('lib', 'Library', 'Building B', [484, 552, 525, 640], 20, [
    'building b',
    'bldg b',
    'library',
    'books',
    'study rooms',
    'learning commons',
  ]),
  bld('a', 'Building A', 'A', [415, 470, 628, 765], 18, ['building a', 'bldg a']),
  bld('ap', 'Building A+', 'A+', [412, 482, 540, 625], 16, ['building a+', 'bldg a+', 'a plus']),
  bld('c', 'Building C', 'C', [514, 556, 696, 755], 12, ['building c', 'bldg c']),
  bld('d', 'Building D', 'D', [573, 665, 550, 645], 18, ['building d', 'bldg d']),
  bld('e', 'Building E', 'E', [652, 720, 522, 553], 10, ['building e', 'bldg e']),
  bld('k', 'Building K (CITE)', 'K', [598, 740, 705, 765], 16, ['building k', 'bldg k', 'cite']),
  bld('dome', 'SenecaFields & StingDome', 'Athletics', [852, 952, 362, 525], 12, [
    'stingdome',
    'senecafields',
    'dome',
    'gym',
    'sports',
    'athletics',
    'fields',
  ]),
  bld(
    'res',
    'Residence',
    'RES',
    [856, 952, 548, 568],
    20,
    ['dorm', 'residence', 'housing'],
    [[822, 856, 548, 682]],
  ),
  // Closed buildings use the short "G · Closed" labels from the team's Figma maps.
  bld('f', 'F · Closed', 'Building F', [735, 778, 535, 572], 8, ['building f', 'bldg f', 'closed']),
  bld('g', 'G · Closed', 'Building G', [722, 835, 403, 530], 10, ['building g', 'bldg g', 'closed']),
  bld('h', 'H · Closed', 'Building H', [740, 782, 600, 642], 8, ['building h', 'bldg h', 'closed']),
  bld('bus', 'Bus Garage', 'Service', [313, 337, 428, 488], 8, ['bus garage']),
  bld('maint', 'Maintenance Shop', 'Service', [330, 362, 510, 556], 6, ['maintenance']),
];

type LotSpec = Omit<LotDef, 'x1' | 'x2' | 'z1' | 'z2' | 'drive'> & {
  at: [number, number, number, number];
  driveAt: [number, number, number, number];
};
const lot = ({ at, driveAt, ...d }: LotSpec): LotDef => ({ ...d, ...px(...at), drive: pxTuple(...driveAt) });

export const LOT_DEFS: LotDef[] = [
  lot({
    id: 'P1',
    name: 'Lot P1',
    at: [232, 358, 342, 425],
    driveAt: [300, 314, 332, 342],
    permits: ['student', 'visitor'],
    demand: 0.7,
    acc: 4,
    ev: 0,
    hours: '6:00 AM – 11:00 PM',
    rate: 'Term/Weekly permit or Honk pay-by-phone',
    visitorPeak: false,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P2',
    name: 'Lot P2',
    at: [400, 460, 420, 490],
    driveAt: [392, 400, 440, 456],
    permits: ['visitor', 'accessible'],
    demand: 0.65,
    acc: 4,
    ev: 10,
    hours: '7:00 AM – 10:00 PM',
    rate: 'Short-term · Honk Zone 3801 · permits not valid',
    visitorPeak: true,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P3',
    name: 'Lot P3',
    at: [440, 560, 350, 470],
    driveAt: [480, 494, 332, 350],
    permits: ['student', 'visitor'],
    demand: 0.9,
    acc: 6,
    ev: 0,
    hours: '6:00 AM – 11:00 PM',
    rate: 'Term/Weekly permit or Honk pay-by-phone',
    visitorPeak: false,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P4',
    name: 'Lot P4',
    at: [600, 705, 350, 440],
    driveAt: [640, 654, 332, 350],
    permits: ['student', 'visitor'],
    demand: 0.95,
    acc: 4,
    ev: 0,
    hours: '6:00 AM – 11:00 PM',
    rate: 'Term/Weekly permit or Honk pay-by-phone',
    visitorPeak: false,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P5',
    name: 'Lot P5',
    at: [712, 840, 345, 395],
    driveAt: [760, 774, 332, 345],
    permits: ['student', 'visitor'],
    demand: 0.85,
    acc: 4,
    ev: 0,
    hours: '6:00 AM – 11:00 PM',
    rate: 'Term/Weekly permit or Honk pay-by-phone',
    visitorPeak: false,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P6',
    name: 'Lot P6',
    at: [562, 905, 200, 285],
    driveAt: [700, 714, 285, 310],
    permits: ['staff'],
    demand: 0.75,
    acc: 6,
    ev: 0,
    hours: '24 hours',
    rate: 'Faculty/Staff permit (prototype assumption)',
    visitorPeak: false,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P7',
    name: 'Lot P7',
    at: [150, 560, 178, 287],
    driveAt: [300, 314, 287, 310],
    permits: ['student', 'visitor'],
    demand: 0.6,
    acc: 6,
    ev: 0,
    hours: '6:00 AM – 11:00 PM',
    rate: 'Term/Weekly permit or Honk pay-by-phone',
    visitorPeak: false,
    closed: true,
    closure: 'Closed today for event setup. Use P1, P3 or the Parking Garage (P9).',
  }),
  lot({
    id: 'P8',
    name: 'Lot P8',
    at: [908, 1082, 202, 268],
    driveAt: [880, 894, 268, 310],
    permits: ['staff'],
    demand: 0.5,
    acc: 4,
    ev: 0,
    hours: '24 hours',
    rate: 'Faculty/Staff permit (prototype assumption)',
    visitorPeak: false,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P9',
    name: 'P9 · Parking Garage',
    at: [978, 1045, 362, 497],
    driveAt: [1045, 1055, 420, 434],
    permits: ['student', 'staff', 'visitor'],
    demand: 0.8,
    acc: 6,
    ev: 10,
    hours: '24 hours',
    rate: 'Term/Weekly permit or Honk pay-by-phone',
    visitorPeak: false,
    closed: false,
    closure: null,
  }),
  lot({
    id: 'P10',
    name: 'Lot P10',
    at: [760, 830, 703, 768],
    driveAt: [830, 840, 704, 718],
    permits: ['visitor', 'accessible'],
    demand: 0.6,
    acc: 4,
    ev: 2,
    hours: '7:00 AM – 10:00 PM',
    rate: 'Short-term · Honk Zone 3801 · permits not valid',
    visitorPeak: true,
    closed: false,
    closure: null,
  }),
];

export function roadRects(lots: LotDef[]): [number, number, number, number][] {
  return [...ROADS.map((r) => r.r), ...lots.map((l) => l.drive)];
}

export const PERMIT_LABEL: Record<string, string> = {
  student: 'Student',
  staff: 'Faculty/Staff',
  visitor: 'Visitor (pay)',
  accessible: 'Accessible',
};

export const STATUS_NAME = { av: 'Available', li: 'Limited', fu: 'Full', cl: 'Closed' } as const;
