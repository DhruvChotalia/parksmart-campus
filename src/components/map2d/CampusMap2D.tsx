import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { BUILDINGS, ROADS, STATUS_NAME, WORLD, footprints, roadRects } from '../../data/campus';
import { prefersReducedMotion } from '../../hooks/useDarkMode';
import { stallLabel } from '../../lib/layout';
import { lotInfo } from '../../lib/ranking';
import { treePositions, WALKWAYS } from '../../lib/scenery';
import { useParkStore } from '../../store/useParkStore';
import type { Lot } from '../../types';
import { statusVar } from '../panel/Status';

interface View {
  cx: number;
  cz: number;
  /** Visible world width in scene units. */
  w: number;
}
const HOME: View = { cx: 0, cz: 0, w: 520 };

/** Dashed centre lines along the public streets. */
const ROAD_LINES = ROADS.filter((r) => r.line)
  .map(({ r: [x1, x2, z1, z2] }) =>
    x2 - x1 > z2 - z1 ? `M${x1} ${(z1 + z2) / 2} H${x2}` : `M${(x1 + x2) / 2} ${z1} V${z2}`,
  )
  .join(' ');
const CAR_FILL = ['#d9dde3', '#2b2f36', '#8d939b', '#b3282d', '#2c4f8f', '#f2f2ef', '#4c5a49', '#6b4a33'];

function LotShape({
  lot,
  k,
  onPick,
}: {
  lot: Lot;
  k: number;
  onPick: (lot: Lot, x: number, z: number) => void;
}) {
  const occ = useParkStore((s) => s.occ[lot.id]);
  const profile = useParkStore((s) => s.profile);
  const selected = useParkStore((s) => s.selected === lot.id);
  const mine = useParkStore((s) => (s.car?.lotId === lot.id ? s.car.stall : -1));
  const info = lotInfo(lot, occ, profile);
  const sw = lot.horiz ? 2.3 : 4.9;
  const sh = lot.horiz ? 4.9 : 2.3;
  return (
    <g>
      <rect
        className="lot"
        x={lot.x1}
        y={lot.z1}
        width={lot.x2 - lot.x1}
        height={lot.z2 - lot.z1}
        data-lot={lot.id}
        onClick={(e) => {
          const svg = (e.target as SVGElement).ownerSVGElement!;
          const pt = svg.createSVGPoint();
          pt.x = e.clientX;
          pt.y = e.clientY;
          const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
          onPick(lot, p.x, p.y);
        }}
      />
      {lot.stalls.map((s, i) => {
        const taken = occ?.[i];
        const fill =
          i === mine
            ? 'var(--accent)'
            : taken
              ? CAR_FILL[(i * 7 + lot.id.charCodeAt(0)) % CAR_FILL.length]
              : s.type === 'acc'
                ? '#2a5fd0'
                : s.type === 'ev'
                  ? '#2fa36b'
                  : 'none';
        return (
          <rect
            key={i}
            x={s.x - sw / 2}
            y={s.z - sh / 2}
            width={sw}
            height={sh}
            rx={0.5}
            className="stall"
            style={{ fill, fillOpacity: taken || i === mine ? 1 : 0.55, pointerEvents: 'none' }}
          />
        );
      })}
      {lot.closed && (
        <rect
          x={lot.x1}
          y={lot.z1}
          width={lot.x2 - lot.x1}
          height={lot.z2 - lot.z1}
          fill="url(#hatch)"
          pointerEvents="none"
        />
      )}
      <rect
        className="lot-border"
        x={lot.x1}
        y={lot.z1}
        width={lot.x2 - lot.x1}
        height={lot.z2 - lot.z1}
        stroke={selected ? 'var(--accent)' : `var(--${statusVar(info.st)})`}
        strokeWidth={selected ? 2.4 * k : 1.4}
        pointerEvents="none"
      />
    </g>
  );
}

function LotPin2D({ lot, k }: { lot: Lot; k: number }) {
  const occ = useParkStore((s) => s.occ[lot.id]);
  const profile = useParkStore((s) => s.profile);
  const selectLot = useParkStore((s) => s.selectLot);
  const info = lotInfo(lot, occ, profile);
  const text = lot.closed
    ? 'Closed'
    : info.eligible
      ? profile.accessible
        ? `${info.relFree} ♿`
        : String(info.relFree)
      : 'Permit';
  const colour = `var(--${statusVar(info.st)})`;
  const idW = Math.max(20, lot.id.length * 8.5 + 4); // P1 … P10
  const w = idW + 14 + text.length * 7.5;
  return (
    <g
      transform={`translate(${lot.cx} ${lot.cz}) scale(${k})`}
      role="button"
      tabIndex={0}
      aria-label={`${lot.name}, ${STATUS_NAME[info.st]}, ${info.relFree} spaces`}
      style={{ cursor: 'pointer', opacity: info.eligible ? 1 : 0.6 }}
      onClick={(e) => {
        e.stopPropagation();
        selectLot(lot.id);
      }}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), selectLot(lot.id))}
    >
      <rect
        x={-w / 2}
        y={-30}
        width={w}
        height={26}
        rx={13}
        fill="var(--panel)"
        stroke={colour}
        strokeWidth={2}
      />
      <path d="M-6 -5 L0 2 L6 -5Z" fill={colour} />
      <rect x={-w / 2 + 3} y={-27} width={idW} height={20} rx={10} fill={colour} />
      <text
        x={-w / 2 + 3 + idW / 2}
        y={-12.5}
        textAnchor="middle"
        fontSize={13}
        fontWeight={800}
        fill="var(--panel)"
        fontFamily="var(--f-display)"
      >
        {lot.id}
      </text>
      <text
        x={-w / 2 + idW + 9}
        y={-12.5}
        fontSize={13}
        fontWeight={800}
        fill="var(--ink)"
        fontFamily="var(--f-body)"
      >
        {text}
      </text>
    </g>
  );
}

/** The 2D campus map: approach B of the 2D-vs-3D comparison. Pure SVG, keyboard reachable. */
export default function CampusMap2D() {
  const lots = useParkStore((s) => s.lots);
  const route = useParkStore((s) => s.route);
  const dest = useParkStore((s) => s.dest);
  const setDest = useParkStore((s) => s.setDest);
  const focus = useParkStore((s) => s.focus);
  const picking = useParkStore((s) => s.picking);
  const saveCar = useParkStore((s) => s.saveCar);
  const selectLot = useParkStore((s) => s.selectLot);
  const toast = useParkStore((s) => s.toast);
  const car = useParkStore((s) => s.car);
  const carLot = useParkStore((s) => (s.car ? s.lotById[s.car.lotId] : undefined));

  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [view, setView] = useState<View>(HOME);
  const drag = useRef<{ x: number; y: number; v: View; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const roads = useMemo(() => roadRects(lots), [lots]);
  const trees = useMemo(() => treePositions(lots), [lots]);

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  // Animate to focus requests from the store.
  useEffect(() => {
    if (!focus) return;
    const to: View = focus.dist < 0 ? HOME : { cx: focus.x, cz: focus.z, w: Math.max(90, focus.dist * 1.5) };
    const from = view;
    const dur = prefersReducedMotion() ? 1 : 700;
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setView({
        cx: from.cx + (to.cx - from.cx) * e,
        cz: from.cz + (to.cz - from.cz) * e,
        w: from.w + (to.w - from.w) * e,
      });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const aspect = size.h / Math.max(1, size.w);
  const vh = view.w * aspect;
  const unitsPerPx = view.w / Math.max(1, size.w);
  const k = unitsPerPx; // scale for screen-constant labels

  const zoom = (factor: number, px?: number, py?: number) => {
    setView((v) => {
      const w = Math.max(60, Math.min(900, v.w * factor));
      if (px == null || py == null) return { ...v, w };
      const wx = v.cx - v.w / 2 + px * (v.w / size.w);
      const wz = v.cz - (v.w * aspect) / 2 + py * (v.w / size.w);
      return { cx: wx - (wx - v.cx) * (w / v.w), cz: wz - (wz - v.cz) * (w / v.w), w };
    });
  };

  const onDown = (e: RPointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, v: view, moved: false };
    justDragged.current = false;
  };
  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) (e.currentTarget as Element).setPointerCapture(e.pointerId);
    d.moved = true;
    setView({ ...d.v, cx: d.v.cx - dx * unitsPerPx, cz: d.v.cz - dy * unitsPerPx });
  };
  const onUp = (e: RPointerEvent) => {
    const moved = drag.current?.moved;
    drag.current = null;
    justDragged.current = !!moved;
    if (moved) e.preventDefault();
  };

  const onPickLot = (lot: Lot, x: number, z: number) => {
    if (justDragged.current) return;
    if (picking) {
      if (picking !== lot.id) {
        toast({
          title: `Tap inside ${useParkStore.getState().lotById[picking]?.name}`,
          body: 'Your spot is saved to the lot you chose.',
          severity: 'warn',
        });
        return;
      }
      let best = 0;
      let bd = Infinity;
      lot.stalls.forEach((s, i) => {
        const dd = Math.hypot(s.x - x, s.z - z);
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      });
      saveCar(lot.id, best);
    } else selectLot(lot.id);
  };

  const carStall = car && carLot ? carLot.stalls[car.stall] : null;

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0 }}>
      <svg
        className="map2d"
        viewBox={`${view.cx - view.w / 2} ${view.cz - vh / 2} ${view.w} ${vh}`}
        role="application"
        aria-label="2D campus parking map. Drag to pan, scroll to zoom."
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onWheel={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
        }}
      >
        <defs>
          <pattern
            id="hatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="4" height="8" fill="rgba(240,170,40,0.5)" />
          </pattern>
        </defs>
        <rect
          x={WORLD.x1 - 600}
          y={WORLD.z1 - 600}
          width={WORLD.x2 - WORLD.x1 + 1200}
          height={WORLD.z2 - WORLD.z1 + 1200}
          className="ground"
        />
        {roads.map(([x1, x2, z1, z2], i) => (
          <rect key={i} className="road" x={x1} y={z1} width={x2 - x1} height={z2 - z1} />
        ))}
        <path className="roadline" d={ROAD_LINES} />
        {ROADS.filter((r) => r.name).map(({ name, r: [x1, x2, z1, z2] }) => {
          const vertical = z2 - z1 > x2 - x1;
          // Label sits beside the street, a little in from the campus edge.
          const cx = vertical ? (x1 + x2) / 2 : x1 + (x2 - x1) * 0.42;
          const cz = vertical ? z1 + (z2 - z1) * 0.55 : (z1 + z2) / 2;
          return (
            <g
              key={name}
              transform={`translate(${cx} ${cz}) scale(${k}) rotate(${vertical ? -90 : 0})`}
              style={{ pointerEvents: 'none' }}
            >
              <text
                textAnchor="middle"
                y={4}
                fontSize={11}
                fontWeight={700}
                className="rname"
                strokeWidth={7}
                paintOrder="stroke"
                fontFamily="var(--f-body)"
              >
                {name}
              </text>
            </g>
          );
        })}
        {WALKWAYS.map(([x1, x2, z1, z2], i) => (
          <rect key={i} className="walk" x={x1} y={z1} width={x2 - x1} height={z2 - z1} />
        ))}
        {trees.map(([x, z, s], i) => (
          <circle key={i} className="tree" cx={x} cy={z} r={3 * s} />
        ))}
        {lots.map((lot) => (
          <LotShape key={`${lot.id}-${lot.cap}`} lot={lot} k={k} onPick={onPickLot} />
        ))}
        {BUILDINGS.flatMap(footprints).map((b, i) => (
          <rect
            key={`${b.id}-${i}`}
            className={`bld${dest === b.id ? ' dest' : ''}`}
            x={b.x1}
            y={b.z1}
            width={b.x2 - b.x1}
            height={b.z2 - b.z1}
            rx={1.5}
            onClick={() => !justDragged.current && setDest(b.id)}
          />
        ))}
        {route && route.length > 1 && (
          <>
            <polyline
              className="route"
              points={route.map((p) => p.join(',')).join(' ')}
              style={{ strokeWidth: Math.max(2.2, 5 * k) }}
            />
            <polyline
              className="route-dash"
              points={route.map((p) => p.join(',')).join(' ')}
              style={{ strokeWidth: Math.max(0.8, 1.8 * k) }}
            />
            <circle
              cx={route[0][0]}
              cy={route[0][1]}
              r={Math.max(2.5, 6 * k)}
              fill="var(--accent)"
              stroke="#fff"
              strokeWidth={1.5 * k}
            />
          </>
        )}
        {BUILDINGS.map((b) => (
          <g
            key={b.id}
            transform={`translate(${(b.x1 + b.x2) / 2} ${(b.z1 + b.z2) / 2}) scale(${k})`}
            style={{ pointerEvents: 'none' }}
          >
            <text
              textAnchor="middle"
              y={4}
              fontSize={dest === b.id ? 13 : 11.5}
              fontWeight={700}
              fill={dest === b.id ? '#fff' : 'var(--ink)'}
              stroke={dest === b.id ? 'none' : 'var(--panel)'}
              strokeWidth={3}
              paintOrder="stroke"
              fontFamily="var(--f-body)"
            >
              {b.name}
            </text>
          </g>
        ))}
        {lots.map((lot) => (
          <LotPin2D key={lot.id} lot={lot} k={k} />
        ))}
        {carStall && carLot && (
          <g
            transform={`translate(${carStall.x} ${carStall.z}) scale(${k})`}
            style={{ pointerEvents: 'none' }}
          >
            <circle r={16} fill="var(--accent)" opacity={0.25}>
              {!prefersReducedMotion() && (
                <animate attributeName="r" values="10;22;10" dur="1.8s" repeatCount="indefinite" />
              )}
            </circle>
            <rect x={-46} y={-44} width={92} height={22} rx={7} fill="var(--accent)" />
            <text
              y={-28}
              textAnchor="middle"
              fontSize={12}
              fontWeight={800}
              fill="#fff"
              fontFamily="var(--f-body)"
            >
              Your car · {stallLabel(carLot, carStall)}
            </text>
          </g>
        )}
      </svg>
      <div className="card zoom">
        <button aria-label="Zoom in" onClick={() => zoom(1 / 1.3)}>
          +
        </button>
        <button aria-label="Zoom out" onClick={() => zoom(1.3)}>
          −
        </button>
      </div>
    </div>
  );
}
