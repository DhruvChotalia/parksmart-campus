/**
 * Availability simulator — stands in for the parking sensors that are out of scope for the course.
 * Every tick it advances the shared clock (if running), nudges each lot toward its typical
 * occupancy for that time of day, and writes the result to `lots_live`. Every connected app
 * updates through Supabase Realtime.
 *
 * Usage: npm run simulate            (Ctrl+C to stop)
 *        npm run simulate -- --tick 1000
 */
import { buildLot } from '../src/lib/layout';
import { decodeOcc, encodeOcc, mulberry32, seedLot, stepLot } from '../src/lib/occupancy';
import { fmtTime } from '../src/lib/time';
import type { Lot, LotDef } from '../src/types';
import { adminClient } from './env';

const sb = adminClient();
const tickArg = process.argv.indexOf('--tick');
const TICK_MS = tickArg > 0 ? Number(process.argv[tickArg + 1]) : 1500;
const rng = mulberry32(Date.now());

let lots: Lot[] = [];
let lastMinute: number | null = null;
let lastLogged = -1;
let lastLotsLoad = 0;
let lastWall = Date.now();

async function loadLots() {
  const { data, error } = await sb.from('lots').select('*');
  if (error) throw error;
  lots = (data as Record<string, unknown>[]).map((r) =>
    buildLot({
      id: r.id as string,
      name: r.name as string,
      x1: r.x1 as number,
      x2: r.x2 as number,
      z1: r.z1 as number,
      z2: r.z2 as number,
      permits: r.permits as LotDef['permits'],
      acc: r.acc as number,
      ev: r.ev as number,
      hours: r.hours as string,
      rate: r.rate as string,
      demand: r.demand as number,
      visitorPeak: r.visitor_peak as boolean,
      drive: r.drive as LotDef['drive'],
      closed: r.closed as boolean,
      closure: (r.closure as string) ?? null,
    }),
  );
  lastLotsLoad = Date.now();
}

async function savedCars(): Promise<Map<string, Set<number>>> {
  const { data } = await sb.from('user_state').select('car_lot,car_stall').not('car_lot', 'is', null);
  const m = new Map<string, Set<number>>();
  for (const r of data ?? []) {
    if (!m.has(r.car_lot)) m.set(r.car_lot, new Set());
    m.get(r.car_lot)!.add(r.car_stall);
  }
  return m;
}

async function tick() {
  const now = Date.now();
  const dt = (now - lastWall) / 1000;
  lastWall = now;
  if (now - lastLotsLoad > 10_000) await loadLots(); // pick up staff edits (closures, demand)

  const { data: clock, error: ce } = await sb.from('sim_state').select('*').eq('id', 1).single();
  if (ce) throw ce;
  let minute: number = clock.minute;
  if (clock.running) {
    minute = Math.min(1439, minute + clock.speed * dt);
    await sb
      .from('sim_state')
      .update({ minute, running: minute < 1439, updated_at: new Date().toISOString() })
      .eq('id', 1);
  }

  const jumped = lastMinute != null && Math.abs(minute - lastMinute) > 20;
  lastMinute = minute;

  const [{ data: live }, cars] = await Promise.all([sb.from('lots_live').select('lot_id,occ'), savedCars()]);
  const byLot = new Map((live ?? []).map((r) => [r.lot_id as string, r.occ as string]));
  const updates: { lot_id: string; occ: string; updated_at: string }[] = [];

  for (const lot of lots) {
    const protect = cars.get(lot.id);
    const current = byLot.get(lot.id);
    // Start from the database state so staff overrides and drivers' "I parked here" are respected.
    let occ = current && current.length === lot.cap ? decodeOcc(current, lot.cap) : null;
    let changed = false;
    if (!occ || jumped) {
      occ = seedLot(lot, minute, rng, protect);
      changed = true;
    }
    changed = stepLot(lot, occ, minute, rng, protect) || changed;
    if (changed) updates.push({ lot_id: lot.id, occ: encodeOcc(occ), updated_at: new Date().toISOString() });
  }
  if (updates.length) {
    const { error } = await sb.from('lots_live').upsert(updates);
    if (error) throw error;
  }

  // Log occupancy every 5 simulated minutes for later analysis.
  const bucket = Math.floor(minute / 5);
  if (bucket !== lastLogged) {
    lastLogged = bucket;
    const rows = lots.map((lot) => {
      const s = updates.find((u) => u.lot_id === lot.id)?.occ ?? byLot.get(lot.id) ?? '';
      return {
        lot_id: lot.id,
        sim_minute: minute,
        occupied: [...s].filter((c) => c === '1').length,
        capacity: lot.cap,
      };
    });
    await sb.from('occupancy_log').insert(rows);
  }

  process.stdout.write(
    `\r${fmtTime(minute).padStart(8)} ${clock.running ? '▶' : '⏸'}  updated ${String(updates.length).padStart(2)} lots  ` +
      lots.map((l) => `${l.id}:${(byLot.get(l.id) ?? '').split('1').length - 1}/${l.cap}`).join(' ') +
      '   ',
  );
}

async function main() {
  await loadLots();
  console.log(`ParkSmart simulator — ${lots.length} lots, tick ${TICK_MS} ms. Ctrl+C to stop.`);
  for (;;) {
    try {
      await tick();
    } catch (e) {
      console.error('\nTick failed:', (e as Error).message ?? e);
    }
    await new Promise((r) => setTimeout(r, TICK_MS));
  }
}

main();
