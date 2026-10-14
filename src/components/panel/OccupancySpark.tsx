import { ACC_FACTOR, occupancyAt } from '../../lib/occupancy';
import { fmtTime } from '../../lib/time';
import type { Lot, LotInfo } from '../../types';

/** Typical occupancy two hours either side of now, with the live value marked. */
export function OccupancySpark({
  lot,
  info,
  minute,
  accessible,
}: {
  lot: Lot;
  info: LotInfo;
  minute: number;
  accessible: boolean;
}) {
  const W = 300;
  const H = 74;
  const pad = 4;
  const pts: [number, number][] = [];
  for (let t = -120; t <= 120; t += 6)
    pts.push([t, occupancyAt(lot, minute + t) * (accessible ? ACC_FACTOR : 1)]);
  const X = (t: number) => pad + ((t + 120) / 240) * (W - 2 * pad);
  const Y = (f: number) => H - 16 - f * (H - 30);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ');
  const past = pts.filter((p) => p[0] <= 0);
  const area = `M${X(-120)} ${Y(0)} ${past.map((p) => `L${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ')} L${X(0)} ${Y(0)}Z`;
  const cur = lot.closed ? 0 : 1 - info.relFree / (info.relCap || 1);
  return (
    <div className="spark">
      <h3>
        <span>Occupancy · now and typical</span>
        <span>{fmtTime(minute)}</span>
      </h3>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Occupancy trend: ${Math.round(cur * 100)} percent full now`}
      >
        <line x1={pad} x2={W - pad} y1={Y(1)} y2={Y(1)} stroke="var(--line)" strokeDasharray="3 3" />
        <line x1={pad} x2={W - pad} y1={Y(0)} y2={Y(0)} stroke="var(--line)" />
        <path d={area} fill="var(--accent)" opacity={0.14} />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
        <line x1={X(0)} x2={X(0)} y1={Y(1) - 2} y2={Y(0)} stroke="var(--ink)" strokeWidth={1} />
        <circle cx={X(0)} cy={Y(cur)} r={4} fill="var(--accent)" stroke="var(--panel)" strokeWidth={2} />
        <text x={pad} y={H - 2} fontSize={10} fill="var(--muted)">
          {fmtTime(minute - 120)}
        </text>
        <text x={X(0)} y={H - 2} fontSize={10} fill="var(--ink)" textAnchor="middle" fontWeight={700}>
          Now
        </text>
        <text x={W - pad} y={H - 2} fontSize={10} fill="var(--muted)" textAnchor="end">
          {fmtTime(minute + 120)}
        </text>
        <text x={W - pad} y={Y(1) - 3} fontSize={9} fill="var(--muted)" textAnchor="end">
          100% full
        </text>
      </svg>
    </div>
  );
}
