import { LOT_DEFS } from './campus';
import { buildLot } from '../lib/layout';
import { mulberry32, seedLot, stepLot } from '../lib/occupancy';
import type { Broadcast, Lot, LotDef, SimClock } from '../types';
import type { LotPatch, NewBroadcast, ParkingSource, SourceEvents, UserState } from './source';
import { storage } from '../lib/storage';

const TICK_MS = 700;

/** Demo mode: the whole backend runs in the browser. Same engine as scripts/simulate.ts. */
export class LocalSource implements ParkingSource {
  readonly kind = 'demo' as const;
  private defs: LotDef[] = LOT_DEFS.map((d) => ({ ...d, permits: [...d.permits] }));
  private lots: Lot[] = [];
  private occ: Record<string, Uint8Array> = {};
  private clock: SimClock = { minute: 520, speed: 0, running: false };
  private broadcasts: Broadcast[] = [
    {
      id: 'seed-1',
      lotId: 'P7',
      title: 'P7 closed today',
      body: 'Event setup. Term/Weekly permit holders can use P1, P3 or the Parking Garage (P9).',
      severity: 'warn',
      createdAt: new Date().toISOString(),
    },
  ];
  private ev: SourceEvents | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private rng = mulberry32(20261014);
  private protect: { lotId: string | null; stall: number | null } = { lotId: null, stall: null };

  async connect(ev: SourceEvents) {
    this.ev = ev;
    this.rebuild();
    this.reseed();
    ev.lots(this.defs);
    this.emitAllOcc();
    ev.clock(this.clock);
    ev.broadcasts(this.broadcasts);
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  disconnect() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.ev = null;
  }

  private rebuild() {
    this.lots = this.defs.map(buildLot);
  }

  private keepFor(lot: Lot) {
    return this.protect.lotId === lot.id && this.protect.stall != null ? this.protect.stall : undefined;
  }

  private reseed() {
    for (const lot of this.lots)
      this.occ[lot.id] = seedLot(lot, this.clock.minute, this.rng, this.keepFor(lot));
  }

  private emitAllOcc() {
    for (const lot of this.lots) this.ev?.occ(lot.id, this.occ[lot.id].slice());
    this.ev?.heartbeat(Date.now());
  }

  private tick() {
    if (this.clock.running) {
      this.clock = {
        ...this.clock,
        minute: Math.min(1439, this.clock.minute + this.clock.speed * (TICK_MS / 1000)),
      };
      if (this.clock.minute >= 1439) this.clock.running = false;
      this.ev?.clock(this.clock);
    }
    for (const lot of this.lots) {
      const occ = this.occ[lot.id];
      if (stepLot(lot, occ, this.clock.minute, this.rng, this.keepFor(lot)))
        this.ev?.occ(lot.id, occ.slice());
    }
    this.ev?.heartbeat(Date.now());
  }

  async setClock(patch: Partial<SimClock>) {
    const jump = patch.minute != null && Math.abs(patch.minute - this.clock.minute) > 20;
    this.clock = { ...this.clock, ...patch };
    if (jump) {
      this.reseed();
      this.emitAllOcc();
    }
    this.ev?.clock(this.clock);
  }

  async updateLot(id: string, patch: LotPatch) {
    this.defs = this.defs.map((d) => (d.id === id ? { ...d, ...patch } : d));
    this.rebuild();
    this.ev?.lots(this.defs);
  }

  async setOccupancy(lotId: string, fraction: number) {
    const lot = this.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const occ = this.occ[lotId];
    const order = lot.stalls.map((_, i) => i).sort(() => this.rng() - 0.5);
    const want = Math.round(fraction * lot.cap);
    order.forEach((i, k) => (occ[i] = k < want ? 1 : 0));
    const keep = this.keepFor(lot);
    if (keep != null) occ[keep] = 1;
    this.ev?.occ(lotId, occ.slice());
  }

  async postBroadcast(b: NewBroadcast) {
    this.broadcasts = [
      { ...b, id: crypto.randomUUID(), createdAt: new Date().toISOString() },
      ...this.broadcasts,
    ];
    this.ev?.broadcasts(this.broadcasts);
  }

  async deleteBroadcast(id: string) {
    this.broadcasts = this.broadcasts.filter((b) => b.id !== id);
    this.ev?.broadcasts(this.broadcasts);
  }

  protectStall(lotId: string | null, stall: number | null) {
    this.protect = { lotId, stall };
  }

  async occupyStall(lotId: string, stall: number) {
    const occ = this.occ[lotId];
    if (!occ) return;
    occ[stall] = 1;
    this.ev?.occ(lotId, occ.slice());
  }

  async isAdmin() {
    return true; // demo mode: everyone can open the staff console
  }

  async loadUser(): Promise<UserState> {
    return { profile: storage.get('profile', null), car: storage.get('car', null) };
  }

  async saveUser(s: UserState) {
    storage.set('profile', s.profile);
    storage.set('car', s.car);
  }
}
