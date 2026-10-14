import type { Broadcast, LotDef, Profile, SavedCar, Severity, SimClock } from '../types';

/**
 * A ParkingSource is where lot definitions, live occupancy, the simulated clock and staff
 * broadcasts come from. The UI never talks to Supabase directly — it talks to this interface,
 * so the app runs identically in demo mode (in-browser simulator) and live mode (Supabase).
 */
export interface SourceEvents {
  lots(defs: LotDef[]): void;
  occ(lotId: string, occ: Uint8Array): void;
  clock(c: SimClock): void;
  broadcasts(list: Broadcast[]): void;
  /** Wall-clock ms of the last occupancy update received (for "simulator offline" warnings). */
  heartbeat(at: number): void;
}

export type LotPatch = Partial<Pick<LotDef, 'closed' | 'closure' | 'permits' | 'rate' | 'hours' | 'demand'>>;

export interface NewBroadcast {
  lotId: string | null;
  title: string;
  body: string;
  severity: Severity;
}

export interface UserState {
  profile: Profile | null;
  car: SavedCar | null;
}

export interface ParkingSource {
  readonly kind: 'demo' | 'live';
  connect(ev: SourceEvents): Promise<void>;
  disconnect(): void;
  setClock(patch: Partial<SimClock>): Promise<void>;
  updateLot(id: string, patch: LotPatch): Promise<void>;
  /** Staff override: set a lot to an exact occupancy fraction (0–1). */
  setOccupancy(lotId: string, fraction: number): Promise<void>;
  postBroadcast(b: NewBroadcast): Promise<void>;
  deleteBroadcast(id: string): Promise<void>;
  /** Keep the signed-in user's own car parked while the simulator runs. */
  protectStall(lotId: string | null, stall: number | null): void;
  /** Mark a stall as taken immediately (user just parked there). */
  occupyStall(lotId: string, stall: number): Promise<void>;
  isAdmin(): Promise<boolean>;
  loadUser(): Promise<UserState>;
  saveUser(state: UserState): Promise<void>;
}
