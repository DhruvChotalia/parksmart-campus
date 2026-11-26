import { Html } from '@react-three/drei';
import { BUILDINGS, ROADS, STATUS_NAME } from '../../data/campus';
import { stallLabel } from '../../lib/layout';
import { lotInfo } from '../../lib/ranking';
import { useParkStore } from '../../store/useParkStore';
import type { Lot } from '../../types';

function LotPin({ lot }: { lot: Lot }) {
  const occ = useParkStore((s) => s.occ[lot.id]);
  const profile = useParkStore((s) => s.profile);
  const selected = useParkStore((s) => s.selected === lot.id);
  const selectLot = useParkStore((s) => s.selectLot);
  const info = lotInfo(lot, occ, profile);
  const text = lot.closed
    ? 'Closed'
    : info.eligible
      ? profile.accessible
        ? `${info.relFree} ♿`
        : String(info.relFree)
      : 'Permit';
  return (
    <Html position={[lot.cx, 9, lot.cz]} center zIndexRange={[20, 10]}>
      <div
        className={`pin ${info.st}${info.eligible ? '' : ' inel'}${selected ? ' sel' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={`${lot.name}, ${STATUS_NAME[info.st]}, ${info.relFree} spaces${info.eligible ? '' : ', not available with your permit'}`}
        onClick={() => selectLot(lot.id)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), selectLot(lot.id))}
      >
        <span className="pl">
          <span>{lot.id}</span>
        </span>
        <span className="pn">{text}</span>
      </div>
    </Html>
  );
}

export function Labels() {
  const lots = useParkStore((s) => s.lots);
  const dest = useParkStore((s) => s.dest);
  const setDest = useParkStore((s) => s.setDest);
  const car = useParkStore((s) => s.car);
  const carLot = useParkStore((s) => (s.car ? s.lotById[s.car.lotId] : undefined));
  const stall = car && carLot ? carLot.stalls[car.stall] : null;
  return (
    <>
      {lots.map((l) => (
        <LotPin key={l.id} lot={l} />
      ))}
      {ROADS.filter((r) => r.name).map(({ name, r: [x1, x2, z1, z2] }) => {
        const vertical = z2 - z1 > x2 - x1;
        const x = vertical ? (x1 + x2) / 2 : x1 + (x2 - x1) * 0.42;
        const z = vertical ? z1 + (z2 - z1) * 0.55 : (z1 + z2) / 2;
        return (
          <Html
            key={name!}
            position={[x, 1, z]}
            center
            zIndexRange={[5, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="rlabel">{name}</div>
          </Html>
        );
      })}
      {BUILDINGS.map((b) => (
        <Html
          key={b.id}
          position={[(b.x1 + b.x2) / 2, b.h + 3, (b.z1 + b.z2) / 2]}
          center
          zIndexRange={[9, 0]}
        >
          <div className={`blabel${dest === b.id ? ' dest' : ''}`} onClick={() => setDest(b.id)}>
            {dest === b.id ? '◎ ' : ''}
            {b.name}
          </div>
        </Html>
      ))}
      {stall && carLot && (
        <Html position={[stall.x, 10, stall.z]} center zIndexRange={[30, 20]}>
          <div className="carpin">Your car · {stallLabel(carLot, stall)}</div>
        </Html>
      )}
    </>
  );
}
