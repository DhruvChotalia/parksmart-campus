import { Link } from 'react-router-dom';
import { stallLabel } from '../../lib/layout';
import { fmtTime } from '../../lib/time';
import { useParkStore } from '../../store/useParkStore';
import { DestinationSearch } from './DestinationSearch';
import { LotDetail } from './LotDetail';
import { LotResults } from './LotResults';
import { ProfilePicker } from './ProfilePicker';

function CarCard() {
  const car = useParkStore((s) => s.car);
  const lot = useParkStore((s) => (s.car ? s.lotById[s.car.lotId] : undefined));
  const findCar = useParkStore((s) => s.findCar);
  const clearCar = useParkStore((s) => s.clearCar);
  if (!car || !lot) return null;
  const s = lot.stalls[car.stall];
  return (
    <div className="car-card">
      <svg
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M5 17h14M6 17l1.5-5h9L18 17M7 17v2M17 17v2" />
      </svg>
      <div>
        <b>Your car · {stallLabel(lot, s)}</b>
        <small>
          {lot.name} · saved {fmtTime(car.savedAt)}
        </small>
      </div>
      <button className="btn" onClick={findCar}>
        Find
      </button>
      <button className="btn" onClick={clearCar} aria-label="Clear saved spot" title="Clear saved spot">
        ×
      </button>
    </div>
  );
}

export function Panel() {
  const selected = useParkStore((s) => s.selected);
  const mode = useParkStore((s) => s.mode);
  const runDemo = useParkStore((s) => s.runDemoScenario);
  return (
    <aside className="panel" aria-label="Parking finder">
      <div className="brand">
        <Link to="/" className="sign" aria-label="ParkSmart Campus home">
          P
        </Link>
        <div>
          <h1>ParkSmart Campus</h1>
          <p>
            <span className={`mode-dot${mode === 'live' ? ' live' : ''}`} aria-hidden="true" />
            {mode === 'live' ? 'Live data' : 'Demo mode · simulated data'}
          </p>
        </div>
        <button className="pill-btn" onClick={runDemo} title="Play Harleen's 9:00 AM use case">
          ▶ Demo scenario
        </button>
      </div>
      <div className="panel-scroll">
        <CarCard />
        {selected ? (
          <LotDetail lotId={selected} />
        ) : (
          <>
            <ProfilePicker />
            <DestinationSearch />
            <LotResults />
          </>
        )}
      </div>
    </aside>
  );
}
