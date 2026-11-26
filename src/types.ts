/** Shared domain types for ParkSmart Campus. Coordinates are scene units (x = east, z = south). */

export type UserPermit = 'student' | 'staff' | 'visitor';
export type Permit = UserPermit | 'accessible';
export type StallType = 'reg' | 'acc' | 'ev';
/** av = Available, li = Limited, fu = Full, cl = Closed */
export type Status = 'av' | 'li' | 'fu' | 'cl';

export interface Rect {
  x1: number;
  x2: number;
  z1: number;
  z2: number;
}

export interface Building extends Rect {
  id: string;
  name: string;
  code: string;
  h: number;
  aliases: string[];
  /** Extra footprint rectangles for L-shaped buildings (drawn and blocking, but one label). */
  wings?: Rect[];
}

/** A lot as stored in the database / seed data. */
export interface LotDef extends Rect {
  id: string;
  name: string;
  permits: Permit[];
  acc: number;
  ev: number;
  hours: string;
  rate: string;
  demand: number;
  visitorPeak: boolean;
  /** Driveway rectangle [x1, x2, z1, z2] connecting the lot to the ring road. */
  drive: [number, number, number, number];
  closed: boolean;
  closure: string | null;
}

export interface Stall {
  idx: number;
  x: number;
  z: number;
  row: number;
  num: number;
  type: StallType;
}

export interface LotGeometry {
  horiz: boolean;
  rows: number;
  per: number;
  stalls: Stall[];
  cx: number;
  cz: number;
  cap: number;
  capAcc: number;
  capEv: number;
}

export type Lot = LotDef & LotGeometry;

export interface SimClock {
  /** Minutes after midnight (simulated). */
  minute: number;
  /** Simulated minutes per real second. */
  speed: number;
  running: boolean;
}

export interface Profile {
  permit: UserPermit;
  accessible: boolean;
}

export interface SavedCar {
  lotId: string;
  stall: number;
  /** Simulated minute when saved (for display). */
  savedAt: number;
}

export type Severity = 'info' | 'ok' | 'warn' | 'bad';

export interface Broadcast {
  id: string;
  lotId: string | null;
  title: string;
  body: string;
  severity: Severity;
  createdAt: string;
}

export interface LotInfo {
  free: number;
  freeAcc: number;
  freeEv: number;
  /** Free spaces relevant to the current profile (accessible stalls if accessible). */
  relFree: number;
  relCap: number;
  st: Status;
  eligible: boolean;
}

export type Point = [number, number];
