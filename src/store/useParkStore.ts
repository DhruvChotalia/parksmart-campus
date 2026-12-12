import { create } from 'zustand';
import { BUILDINGS } from '../data/campus';
import { LocalSource } from '../data/localSource';
import type { ParkingSource } from '../data/source';
import { SupabaseSource } from '../data/supabaseSource';
import { buildLot, stallLabel } from '../lib/layout';
import { lotToBuilding, routeTo } from '../lib/pathfinding';
import { bestLot, lotInfo } from '../lib/ranking';
import { storage } from '../lib/storage';
import { fmtTime } from '../lib/time';
import type {
  Broadcast,
  Building,
  Lot,
  LotDef,
  Point,
  Profile,
  SavedCar,
  Severity,
  SimClock,
  Status,
} from '../types';

export type SortKey = 'best' | 'walk' | 'spaces';
/** '3d' and '2d' are the map conditions; 'list' is the map-free condition (ListPrototype). */
export type ViewMode = '3d' | '2d' | 'list';

export interface Focus {
  x: number;
  z: number;
  dist: number;
  nonce: number;
}

export interface Toast {
  id: number;
  title: string;
  body?: string;
  severity: Severity;
  lotId?: string;
}

interface ParkState {
  source: ParkingSource | null;
  mode: 'demo' | 'live';
  phase: 'connecting' | 'ready' | 'error';
  error: string | null;

  lots: Lot[];
  lotById: Record<string, Lot>;
  occ: Record<string, Uint8Array>;
  occVersion: number;
  clock: SimClock;
  broadcasts: Broadcast[];
  heartbeat: number;

  profile: Profile;
  dest: string | null;
  selected: string | null;
  sort: SortKey;
  filters: { ev: boolean; hideFull: boolean };
  view: ViewMode;
  car: SavedCar | null;
  picking: string | null;
  route: Point[] | null;
  focus: Focus | null;
  alertsOn: boolean;
  toasts: Toast[];

  init(): Promise<void>;
  setProfile(p: Partial<Profile>): void;
  setDest(id: string | null): void;
  selectLot(id: string | null, fly?: boolean): void;
  setSort(s: SortKey): void;
  toggleFilter(k: 'ev' | 'hideFull'): void;
  setView(v: ViewMode): void;
  focusOn(x: number, z: number, dist?: number): void;
  resetFocus(): void;
  startPick(lotId: string): void;
  cancelPick(): void;
  saveCar(lotId: string, stall: number): void;
  suggestStall(lotId: string): number;
  clearCar(): void;
  findCar(): void;
  setAlertsOn(on: boolean): void;
  setClock(patch: Partial<SimClock>): void;
  toast(t: Omit<Toast, 'id'>): void;
  dismissToast(id: number): void;
  runDemoScenario(): void;
}

export const buildingById: Record<string, Building> = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

function makeSource(): ParkingSource {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return url && key ? new SupabaseSource(url, key) : new LocalSource();
}

let toastSeq = 1;
let lastAlertAt = 0;
let prevStatus: Record<string, Status> = {};

function routeBounds(pts: Point[]) {
  let x1 = Infinity,
    x2 = -Infinity,
    z1 = Infinity,
    z2 = -Infinity;
  for (const [x, z] of pts) {
    x1 = Math.min(x1, x);
    x2 = Math.max(x2, x);
    z1 = Math.min(z1, z);
    z2 = Math.max(z2, z);
  }
  return { cx: (x1 + x2) / 2, cz: (z1 + z2) / 2, span: Math.max(x2 - x1, z2 - z1) };
}

export const useParkStore = create<ParkState>((set, get) => {
  const persistUser = () => {
    const { source, profile, car } = get();
    storage.set('profile', profile);
    storage.set('car', car);
    source?.saveUser({ profile, car }).catch(() => undefined);
  };

  const fitRoute = (pts: Point[]) => {
    const b = routeBounds(pts);
    get().focusOn(b.cx, b.cz, Math.max(150, b.span * 1.55));
  };

  const routeForLot = (lotId: string, fly: boolean) => {
    const { dest, lotById } = get();
    const lot = lotById[lotId];
    if (!lot) return;
    if (!dest || lot.closed) {
      set({ route: null });
      if (fly) get().focusOn(lot.cx, lot.cz, 150);
      return;
    }
    const r = lotToBuilding(lot, buildingById[dest]);
    set({ route: r ? r.pts : null });
    if (r && fly) fitRoute(r.pts);
  };

  const checkStatusAlerts = (lotId: string) => {
    const { lotById, occ, profile, alertsOn, clock } = get();
    const lot = lotById[lotId];
    if (!lot) return;
    const info = lotInfo(lot, occ[lotId], profile);
    const prev = prevStatus[lotId];
    prevStatus[lotId] = info.st;
    if (!prev || prev === info.st || !alertsOn || !info.eligible || lot.closed) return;
    const now = Date.now();
    if (now - lastAlertAt < 2500) return;
    lastAlertAt = now;
    const alt = bestLot(
      get().lots.filter((l) => l.id !== lotId),
      occ,
      profile,
      get().dest ? buildingById[get().dest!] : null,
    );
    const title =
      info.st === 'fu'
        ? `${lot.name} is now full`
        : info.st === 'li'
          ? `${lot.name} has limited space`
          : `${lot.name} has space again`;
    const body =
      info.st === 'fu'
        ? alt
          ? `Try ${alt.lot.name} instead.`
          : 'No other lots for your permit have space.'
        : `${info.relFree} ${profile.accessible ? 'accessible ' : ''}spaces left · ${fmtTime(clock.minute)}`;
    get().toast({
      title,
      body,
      severity: info.st === 'fu' ? 'bad' : info.st === 'li' ? 'warn' : 'ok',
      lotId,
    });
  };

  const resetStatusBaseline = () => {
    const { lots, occ, profile } = get();
    prevStatus = {};
    for (const l of lots) prevStatus[l.id] = lotInfo(l, occ[l.id], profile).st;
  };

  return {
    source: null,
    mode: 'demo',
    phase: 'connecting',
    error: null,
    lots: [],
    lotById: {},
    occ: {},
    occVersion: 0,
    clock: { minute: 520, speed: 0, running: false },
    broadcasts: [],
    heartbeat: 0,
    profile: storage.get<Profile>('profile', { permit: 'student', accessible: false }),
    // A destination saved before the campus map changed may no longer exist.
    dest: ((d) => (d && buildingById[d] ? d : null))(storage.get<string | null>('dest', null)),
    selected: null,
    sort: 'best',
    filters: { ev: false, hideFull: false },
    view: '3d',
    car: storage.get<SavedCar | null>('car', null),
    picking: null,
    route: null,
    focus: null,
    alertsOn: storage.get('alertsOn', true),
    toasts: [],

    async init() {
      if (get().source) return;
      const events = {
        lots: (defs: LotDef[]) => {
          const lots = defs.map(buildLot);
          set({ lots, lotById: Object.fromEntries(lots.map((l) => [l.id, l])) });
          const car = get().car;
          if (car && (!get().lotById[car.lotId] || car.stall >= get().lotById[car.lotId].cap))
            set({ car: null });
        },
        occ: (lotId: string, occ: Uint8Array) => {
          set((s) => ({ occ: { ...s.occ, [lotId]: occ }, occVersion: s.occVersion + 1 }));
          checkStatusAlerts(lotId);
        },
        clock: (c: SimClock) => set({ clock: c }),
        broadcasts: (list: Broadcast[]) => {
          const known = new Set(get().broadcasts.map((b) => b.id));
          const fresh = get().phase === 'ready' ? list.filter((b) => !known.has(b.id)) : [];
          set({ broadcasts: list });
          fresh.forEach((b) =>
            get().toast({ title: b.title, body: b.body, severity: b.severity, lotId: b.lotId ?? undefined }),
          );
        },
        heartbeat: (at: number) => set({ heartbeat: at }),
      };
      let source = makeSource();
      set({ source, mode: source.kind });
      try {
        await source.connect(events);
      } catch (e) {
        source.disconnect();
        source = new LocalSource();
        set({ source, mode: 'demo', error: e instanceof Error ? e.message : String(e) });
        await source.connect(events);
        get().toast({
          title: 'Live server unavailable',
          body: 'Showing demo data instead.',
          severity: 'warn',
        });
      }
      const user = await source.loadUser().catch(() => null);
      if (user?.profile) set({ profile: user.profile });
      if (user?.car !== undefined) set({ car: user.car });
      const car = get().car;
      source.protectStall(car?.lotId ?? null, car?.stall ?? null);
      resetStatusBaseline();
      set({ phase: 'ready' });
      const dest = get().dest;
      if (dest && buildingById[dest]) get().setDest(dest);
    },

    setProfile(p) {
      set((s) => ({ profile: { ...s.profile, ...p } }));
      persistUser();
      resetStatusBaseline();
      const { dest, selected } = get();
      if (selected) routeForLot(selected, false);
      else if (dest) get().setDest(dest);
    },

    setDest(id) {
      storage.set('dest', id);
      set({ dest: id, selected: null });
      if (!id) {
        set({ route: null });
        return;
      }
      const { lots, occ, profile } = get();
      const b = buildingById[id];
      const best = bestLot(lots, occ, profile, b);
      if (best) {
        const r = lotToBuilding(best.lot, b);
        set({ route: r?.pts ?? null });
        if (r) fitRoute(r.pts);
      } else {
        set({ route: null });
        get().focusOn((b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2, 200);
      }
    },

    selectLot(id, fly = true) {
      set({ selected: id });
      if (id) routeForLot(id, fly);
      else set({ route: null });
    },

    setSort: (sort) => set({ sort }),
    toggleFilter: (k) => set((s) => ({ filters: { ...s.filters, [k]: !s.filters[k] } })),
    setView: (view) => set({ view }),

    focusOn(x, z, dist = 160) {
      set({ focus: { x, z, dist, nonce: Date.now() + Math.random() } });
    },
    resetFocus() {
      set({ focus: { x: 0, z: 0, dist: -1, nonce: Date.now() } });
    },

    startPick(lotId) {
      const lot = get().lotById[lotId];
      set({ picking: lotId });
      if (lot) get().focusOn(lot.cx, lot.cz, 110);
    },
    cancelPick: () => set({ picking: null }),

    suggestStall(lotId) {
      const { lotById, occ, dest, profile } = get();
      const lot = lotById[lotId];
      const b = dest ? buildingById[dest] : null;
      let best = 0;
      let bd = Infinity;
      lot.stalls.forEach((s, i) => {
        if (occ[lotId]?.[i]) return;
        if (s.type === 'acc' && !profile.accessible) return;
        const d = b ? Math.hypot(s.x - (b.x1 + b.x2) / 2, s.z - (b.z1 + b.z2) / 2) : i;
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      return best;
    },

    saveCar(lotId, stall) {
      const { source, clock, lotById } = get();
      const lot = lotById[lotId];
      const car: SavedCar = { lotId, stall, savedAt: Math.round(clock.minute) };
      set({ car, picking: null });
      source?.protectStall(lotId, stall);
      source?.occupyStall(lotId, stall).catch(() => undefined);
      persistUser();
      const s = lot.stalls[stall];
      get().toast({
        title: `Spot saved: ${stallLabel(lot, s)}`,
        body: `${lot.name}, row ${s.row + 1}, stall ${s.num}. Use Find my car when you head back.`,
        severity: 'info',
      });
    },

    clearCar() {
      set({ car: null, route: null });
      get().source?.protectStall(null, null);
      persistUser();
    },

    findCar() {
      const { car, lotById, dest } = get();
      if (!car || !lotById[car.lotId]) {
        get().toast({
          title: 'No spot saved yet',
          body: 'Open a lot and choose Save my spot after you park.',
          severity: 'warn',
        });
        return;
      }
      const lot = lotById[car.lotId];
      const s = lot.stalls[car.stall];
      // Walk back from the destination, or from the nearest building if none was chosen.
      const mid = (b: Building) => Math.hypot((b.x1 + b.x2) / 2 - s.x, (b.z1 + b.z2) / 2 - s.z);
      const from =
        (dest && buildingById[dest]) ||
        BUILDINGS.filter((b) => !b.name.includes('Closed')).reduce((a, b) => (mid(b) < mid(a) ? b : a));
      const r = routeTo(s.x, s.z, from);
      set({ selected: null });
      if (r) {
        set({ route: [...r.pts].reverse() });
        fitRoute(r.pts);
      } else get().focusOn(s.x, s.z, 100);
      get().toast({
        title: `Your car: ${lot.name}, ${stallLabel(lot, s)}`,
        body: r ? `${r.minutes} min walk from ${from.name}. Follow the red line.` : undefined,
        severity: 'info',
      });
    },

    setAlertsOn(on) {
      storage.set('alertsOn', on);
      set({ alertsOn: on });
      get().toast({
        title: on ? 'Parking alerts on' : 'Parking alerts off',
        body: on ? 'You will hear when lots for your permit fill up or open up.' : undefined,
        severity: 'info',
      });
    },

    setClock(patch) {
      const { source, clock } = get();
      set({ clock: { ...clock, ...patch } });
      source
        ?.setClock(patch)
        .catch((e) =>
          get().toast({ title: 'Could not change the time', body: String(e.message ?? e), severity: 'bad' }),
        );
      if (patch.minute != null && Math.abs(patch.minute - clock.minute) > 20)
        setTimeout(resetStatusBaseline, 50);
    },

    toast(t) {
      const id = toastSeq++;
      set((s) => ({ toasts: [{ ...t, id }, ...s.toasts].slice(0, 3) }));
      setTimeout(() => get().dismissToast(id), 6500);
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    runDemoScenario() {
      set({ profile: { permit: 'student', accessible: false }, view: '3d' });
      persistUser();
      get().setClock({ minute: 525, speed: 2.4, running: true });
      setTimeout(() => {
        resetStatusBaseline();
        get().setDest('d');
        get().toast({
          title: 'Harleen · 9:00 AM class in Building D',
          body: 'Term permit. ParkSmart ranks lots by walk time and live space, and warns that P2 and P10 are short-term only.',
          severity: 'info',
        });
      }, 120);
    },
  };
});
