/**
 * Loads the campus (src/data/campus.ts) into Supabase and fills each lot to its typical level.
 * Usage: npm run seed            (safe to re-run; upserts everything)
 */
import { BUILDINGS, LOT_DEFS } from '../src/data/campus';
import { buildLot } from '../src/lib/layout';
import { encodeOcc, mulberry32, seedLot } from '../src/lib/occupancy';
import { adminClient } from './env';

const sb = adminClient();
const START_MINUTE = 520; // 8:40 AM

async function main() {
  const b = await sb.from('buildings').upsert(BUILDINGS.map((x) => ({ ...x })));
  if (b.error) throw b.error;

  const l = await sb.from('lots').upsert(
    LOT_DEFS.map((d) => ({
      id: d.id,
      name: d.name,
      x1: d.x1,
      x2: d.x2,
      z1: d.z1,
      z2: d.z2,
      permits: d.permits,
      acc: d.acc,
      ev: d.ev,
      hours: d.hours,
      rate: d.rate,
      demand: d.demand,
      visitor_peak: d.visitorPeak,
      drive: d.drive,
      closed: d.closed,
      closure: d.closure,
    })),
  );
  if (l.error) throw l.error;

  const rng = mulberry32(Date.now());
  const live = LOT_DEFS.map((d) => {
    const lot = buildLot(d);
    return {
      lot_id: d.id,
      occ: encodeOcc(seedLot(lot, START_MINUTE, rng)),
      updated_at: new Date().toISOString(),
    };
  });
  const lv = await sb.from('lots_live').upsert(live);
  if (lv.error) throw lv.error;

  const c = await sb.from('sim_state').upsert({ id: 1, minute: START_MINUTE, speed: 2.4, running: false });
  if (c.error) throw c.error;

  const total = LOT_DEFS.reduce((a, d) => a + buildLot(d).cap, 0);
  console.log(
    `Seeded ${BUILDINGS.length} buildings, ${LOT_DEFS.length} lots, ${total} stalls. Clock set to 8:40 AM.`,
  );
}

main().catch((e) => {
  console.error('Seed failed:', e.message ?? e);
  process.exit(1);
});
