import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { buildLot } from '../lib/layout';
import { decodeOcc, encodeOcc, mulberry32 } from '../lib/occupancy';
import { storage } from '../lib/storage';
import type { Broadcast, LotDef, Permit, SimClock } from '../types';
import type { LotPatch, NewBroadcast, ParkingSource, SourceEvents, UserState } from './source';

/* Row shapes as stored in Postgres (see supabase/migrations/001_schema.sql). */
interface LotRow {
  id: string;
  name: string;
  x1: number;
  x2: number;
  z1: number;
  z2: number;
  permits: Permit[];
  acc: number;
  ev: number;
  hours: string;
  rate: string;
  demand: number;
  visitor_peak: boolean;
  drive: number[];
  closed: boolean;
  closure: string | null;
}
interface LiveRow {
  lot_id: string;
  occ: string;
  updated_at: string;
}
interface ClockRow {
  minute: number;
  speed: number;
  running: boolean;
}
interface BroadcastRow {
  id: string;
  lot_id: string | null;
  title: string;
  body: string;
  severity: Broadcast['severity'];
  created_at: string;
}

const toDef = (r: LotRow): LotDef => ({
  id: r.id,
  name: r.name,
  x1: r.x1,
  x2: r.x2,
  z1: r.z1,
  z2: r.z2,
  permits: r.permits,
  acc: r.acc,
  ev: r.ev,
  hours: r.hours,
  rate: r.rate,
  demand: r.demand,
  visitorPeak: r.visitor_peak,
  drive: r.drive as LotDef['drive'],
  closed: r.closed,
  closure: r.closure,
});
const toBroadcast = (r: BroadcastRow): Broadcast => ({
  id: r.id,
  lotId: r.lot_id,
  title: r.title,
  body: r.body,
  severity: r.severity,
  createdAt: r.created_at,
});

/** Live mode: data comes from Supabase Postgres with Realtime subscriptions. */
export class SupabaseSource implements ParkingSource {
  readonly kind = 'live' as const;
  private sb: SupabaseClient;
  private ch: RealtimeChannel | null = null;
  private defs: LotDef[] = [];
  private broadcasts: Broadcast[] = [];
  private ev: SourceEvents | null = null;
  private userId: string | null = null;

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey, { realtime: { params: { eventsPerSecond: 20 } } });
  }

  private capOf(lotId: string) {
    const d = this.defs.find((x) => x.id === lotId);
    return d ? buildLot(d).cap : 0;
  }

  async connect(ev: SourceEvents) {
    this.ev = ev;
    // Anonymous sign-in gives each device a user id for saved cars (enable it in Auth settings).
    // If it is disabled the app still works; user state falls back to localStorage.
    try {
      const { data } = await this.sb.auth.getSession();
      if (data.session) this.userId = data.session.user.id;
      else {
        const res = await this.sb.auth.signInAnonymously();
        this.userId = res.data.user?.id ?? null;
      }
    } catch {
      this.userId = null;
    }

    const [lots, live, clock, bc] = await Promise.all([
      this.sb.from('lots').select('*').order('id'),
      this.sb.from('lots_live').select('*'),
      this.sb.from('sim_state').select('minute,speed,running').eq('id', 1).maybeSingle(),
      this.sb.from('broadcasts').select('*').order('created_at', { ascending: false }).limit(20),
    ]);
    if (lots.error) throw new Error(`Could not load lots: ${lots.error.message}`);
    this.defs = (lots.data as LotRow[]).map(toDef);
    ev.lots(this.defs);
    for (const r of (live.data ?? []) as LiveRow[]) ev.occ(r.lot_id, decodeOcc(r.occ, this.capOf(r.lot_id)));
    const latest = Math.max(0, ...((live.data ?? []) as LiveRow[]).map((r) => Date.parse(r.updated_at)));
    ev.heartbeat(latest || Date.now());
    if (clock.data) ev.clock(clock.data as ClockRow);
    this.broadcasts = ((bc.data ?? []) as BroadcastRow[]).map(toBroadcast);
    ev.broadcasts(this.broadcasts);

    this.ch = this.sb
      .channel('parksmart-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lots_live' }, (p) => {
        const r = p.new as LiveRow;
        if (!r?.lot_id) return;
        this.ev?.occ(r.lot_id, decodeOcc(r.occ, this.capOf(r.lot_id)));
        this.ev?.heartbeat(Date.now());
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lots' }, (p) => {
        const r = p.new as LotRow;
        if (!r?.id) return;
        const def = toDef(r);
        this.defs = this.defs.some((d) => d.id === def.id)
          ? this.defs.map((d) => (d.id === def.id ? def : d))
          : [...this.defs, def];
        this.ev?.lots(this.defs);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sim_state' }, (p) => {
        this.ev?.clock(p.new as ClockRow);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'broadcasts' }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          this.broadcasts = this.broadcasts.filter((b) => b.id !== id);
        } else {
          const b = toBroadcast(p.new as BroadcastRow);
          this.broadcasts = [b, ...this.broadcasts.filter((x) => x.id !== b.id)];
        }
        this.ev?.broadcasts(this.broadcasts);
      })
      .subscribe();
  }

  disconnect() {
    if (this.ch) this.sb.removeChannel(this.ch);
    this.ch = null;
    this.ev = null;
  }

  private async check<T extends { error: { message: string } | null }>(p: PromiseLike<T>) {
    const res = await p;
    if (res.error) throw new Error(res.error.message);
    return res;
  }

  async setClock(patch: Partial<SimClock>) {
    await this.check(this.sb.from('sim_state').update(patch).eq('id', 1));
  }

  async updateLot(id: string, patch: LotPatch) {
    const row: Record<string, unknown> = { ...patch };
    await this.check(this.sb.from('lots').update(row).eq('id', id));
  }

  async setOccupancy(lotId: string, fraction: number) {
    const cap = this.capOf(lotId);
    const rng = mulberry32(Date.now());
    const order = Array.from({ length: cap }, (_, i) => i).sort(() => rng() - 0.5);
    const occ = new Uint8Array(cap);
    const want = Math.round(fraction * cap);
    order.forEach((i, k) => (occ[i] = k < want ? 1 : 0));
    await this.check(
      this.sb
        .from('lots_live')
        .upsert({ lot_id: lotId, occ: encodeOcc(occ), updated_at: new Date().toISOString() }),
    );
  }

  async postBroadcast(b: NewBroadcast) {
    await this.check(
      this.sb
        .from('broadcasts')
        .insert({ lot_id: b.lotId, title: b.title, body: b.body, severity: b.severity }),
    );
  }

  async deleteBroadcast(id: string) {
    await this.check(this.sb.from('broadcasts').delete().eq('id', id));
  }

  protectStall() {
    /* The simulator reads saved_cars and never moves a saved car (see scripts/simulate.ts). */
  }

  async occupyStall(lotId: string, stall: number) {
    // Security-definer RPC so drivers can mark exactly one stall without write access to lots_live.
    await this.sb.rpc('occupy_stall', { p_lot: lotId, p_stall: stall });
  }

  async isAdmin() {
    if (!this.userId) return false;
    const { data } = await this.sb.from('staff').select('user_id').eq('user_id', this.userId).maybeSingle();
    return !!data;
  }

  get currentUserId() {
    return this.userId;
  }

  async loadUser(): Promise<UserState> {
    const local: UserState = { profile: storage.get('profile', null), car: storage.get('car', null) };
    if (!this.userId) return local;
    const { data } = await this.sb.from('user_state').select('*').eq('user_id', this.userId).maybeSingle();
    if (!data) return local;
    return {
      profile: data.permit ? { permit: data.permit, accessible: !!data.accessible } : local.profile,
      car: data.car_lot
        ? { lotId: data.car_lot, stall: data.car_stall, savedAt: data.car_saved_minute ?? 0 }
        : null,
    };
  }

  async saveUser(s: UserState) {
    storage.set('profile', s.profile);
    storage.set('car', s.car);
    if (!this.userId) return;
    await this.sb.from('user_state').upsert({
      user_id: this.userId,
      permit: s.profile?.permit ?? 'student',
      accessible: s.profile?.accessible ?? false,
      car_lot: s.car?.lotId ?? null,
      car_stall: s.car?.stall ?? null,
      car_saved_minute: s.car?.savedAt ?? null,
      updated_at: new Date().toISOString(),
    });
  }
}
