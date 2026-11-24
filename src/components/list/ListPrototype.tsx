import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BUILDINGS, PERMIT_LABEL, STATUS_NAME } from '../../data/campus';
import { useRanked } from '../../hooks/useRanked';
import { lotToBuilding, routeTo } from '../../lib/pathfinding';
import { stallSteps, walkingSteps, type Step } from '../../lib/directions';
import { stallLabel } from '../../lib/layout';
import { forecastFull, ineligibleReason, usable, type Ranked } from '../../lib/ranking';
import { fmtTime } from '../../lib/time';
import { buildingById, useParkStore } from '../../store/useParkStore';
import type { Building, UserPermit } from '../../types';
import { OccupancySpark } from '../panel/OccupancySpark';
import { StatusBadge, StatusIcon, statusVar } from '../panel/Status';
import './list.css';

/**
 * Condition 3 of the usability study: the same app with no map. The screen flow follows the
 * team's Figma prototype (home → search → destination → results → lot → spot → save → walk →
 * find my car), but every number comes from the same store, ranking, occupancy and routing
 * engine as the 2D and 3D conditions, so only the presentation differs between conditions.
 */

type Screen =
  | 'home'
  | 'search'
  | 'dest'
  | 'filters'
  | 'results'
  | 'lot'
  | 'spot'
  | 'save'
  | 'walk'
  | 'car'
  | 'profile';
type Tab = 'home' | 'search' | 'car' | 'profile';

const QUICK = ['lib', 'aca', 'eng', 'stu', 'wel'];
const PERMITS: { id: UserPermit; label: string }[] = [
  { id: 'student', label: 'Student' },
  { id: 'staff', label: 'Faculty / Staff' },
  { id: 'visitor', label: 'Visitor' },
];

function searchBuildings(q: string): Building[] {
  const t = q.trim().toLowerCase();
  if (!t) return BUILDINGS;
  return BUILDINGS.filter((b) =>
    [b.name.toLowerCase(), b.code.toLowerCase(), ...b.aliases].some((s) => s.includes(t)),
  );
}

/* ---------- small pieces ---------- */

const Ico = {
  back: <path d="m15 18-6-6 6-6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  home: <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  car: <path d="M5 17h14M6 17l1.5-5h9L18 17M7 17v2M17 17v2" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  chev: <path d="m9 6 6 6-6 6" />,
  walk: (
    <>
      <circle cx="13" cy="4" r="2" />
      <path d="m9 21 2-6 3 2v4M8 12l3-4 3 2 3 1M11 8l-1 5" />
    </>
  ),
  check: <path d="m5 12 5 5 9-10" />,
};
function Icon({ d, size = 20 }: { d: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d}
    </svg>
  );
}

function StepIcon({ icon, n }: { icon: Step['icon']; n: number }) {
  const path: Record<Step['icon'], ReactNode> = {
    start: <path d="M12 19V5M6 11l6-6 6 6" />,
    straight: <path d="M12 19V5M6 11l6-6 6 6" />,
    left: <path d="M18 19v-6a4 4 0 0 0-4-4H6m4-4-4 4 4 4" />,
    right: <path d="M6 19v-6a4 4 0 0 1 4-4h8m-4-4 4 4-4 4" />,
    'slight-left': <path d="M15 19v-5L9 7m-2 5V6h6" />,
    'slight-right': <path d="M9 19v-5l6-7m2 5V6h-6" />,
    arrive: Ico.pin,
  };
  return (
    <span className="lp-stepnum" aria-hidden="true">
      {n}
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {path[icon]}
      </svg>
    </span>
  );
}

function Steps({ steps, title }: { steps: Step[]; title: string }) {
  return (
    <>
      <div className="lp-eyebrow">{title}</div>
      <ol className="lp-steps">
        {steps.map((s, i) => (
          <li key={i}>
            <StepIcon icon={s.icon} n={i + 1} />
            <div>
              <b>{s.text}</b>
              <small>{s.detail}</small>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

function Header({
  step,
  title,
  onBack,
  right,
}: {
  step: string;
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <header className="lp-head">
      {onBack ? (
        <button className="lp-iconbtn" onClick={onBack} aria-label="Back">
          <Icon d={Ico.back} />
        </button>
      ) : (
        <span className="sign lp-sign" aria-hidden="true">
          P
        </span>
      )}
      <div className="lp-head-t">
        <small>{step}</small>
        <h2>{title}</h2>
      </div>
      {right}
    </header>
  );
}

function LotCard({ r, onOpen, flag }: { r: Ranked; onOpen: () => void; flag?: string }) {
  const profile = useParkStore((s) => s.profile);
  const minute = useParkStore((s) => s.clock.minute);
  const evFilter = useParkStore((s) => s.filters.ev);
  const { lot, info } = r;
  const full = forecastFull(lot, minute, profile);
  const dim = !info.eligible || lot.closed;
  return (
    <button
      className={`lp-lot${flag ? ' best' : ''}${dim ? ' dim' : ''}`}
      onClick={onOpen}
      aria-label={`${lot.name}, ${STATUS_NAME[info.st]}, ${info.relFree} spaces${r.walk != null ? `, ${r.walk} minute walk` : ''}`}
    >
      <span className={`lotmark lm-${info.st}`}>{lot.id}</span>
      <span className="lp-lot-main">
        <span className="lp-lot-name">
          {lot.name} <StatusBadge st={info.st} />
          {flag && <span className="lp-flag">{flag}</span>}
        </span>
        <span className="lp-lot-free">
          {lot.closed
            ? (lot.closure ?? 'Temporarily closed')
            : `${info.relFree} of ${info.relCap} ${profile.accessible ? 'accessible spaces' : 'spaces'} free`}
        </span>
        <span className="lp-tags">
          {!lot.closed && !info.eligible && <span className="lp-tag warn">{ineligibleReason(lot)}</span>}
          {!profile.accessible && lot.capAcc > 0 && !lot.closed && (
            <span className="lp-tag">♿ {info.freeAcc} accessible</span>
          )}
          {r.walk != null && <span className="lp-tag">{r.walk}-min walk</span>}
          {evFilter && lot.capEv > 0 && !lot.closed && <span className="lp-tag">{info.freeEv} EV free</span>}
        </span>
        {!lot.closed && info.eligible && (
          <span className="lp-lot-note">
            {full != null ? `Usually full by ${fmtTime(full)}` : 'Space usually lasts the next few hours'} ·{' '}
            {lot.rate}
          </span>
        )}
      </span>
      <Icon d={Ico.chev} size={18} />
    </button>
  );
}

/* ---------- the prototype ---------- */

export default function ListPrototype() {
  const ranked = useRanked();
  const dest = useParkStore((s) => s.dest);
  const setDest = useParkStore((s) => s.setDest);
  const selected = useParkStore((s) => s.selected);
  const selectLot = useParkStore((s) => s.selectLot);
  const profile = useParkStore((s) => s.profile);
  const setProfile = useParkStore((s) => s.setProfile);
  const sort = useParkStore((s) => s.sort);
  const setSort = useParkStore((s) => s.setSort);
  const filters = useParkStore((s) => s.filters);
  const toggleFilter = useParkStore((s) => s.toggleFilter);
  const minute = useParkStore((s) => s.clock.minute);
  const broadcasts = useParkStore((s) => s.broadcasts);
  const car = useParkStore((s) => s.car);
  const lotById = useParkStore((s) => s.lotById);
  const occ = useParkStore((s) => s.occ);
  const saveCar = useParkStore((s) => s.saveCar);
  const clearCar = useParkStore((s) => s.clearCar);
  const suggestStall = useParkStore((s) => s.suggestStall);
  const alertsOn = useParkStore((s) => s.alertsOn);
  const setAlertsOn = useParkStore((s) => s.setAlertsOn);
  const runDemo = useParkStore((s) => s.runDemoScenario);
  const setView = useParkStore((s) => s.setView);
  const mode = useParkStore((s) => s.mode);

  const [stack, setStack] = useState<Screen[]>(['home']);
  const [query, setQuery] = useState('');
  const [walkFrom, setWalkFrom] = useState<'lot' | 'car'>('lot');
  const [pick, setPick] = useState<{ row: number; num: number } | null>(null);
  const screen = stack[stack.length - 1];

  const go = (s: Screen) => setStack((st) => [...st, s]);
  const back = () => {
    if (screen === 'lot') selectLot(null);
    setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
  };
  const tab = (t: Tab) => {
    if (selected) selectLot(null);
    setStack(t === 'home' ? ['home'] : ['home', t]);
  };
  const openLot = (id: string) => {
    selectLot(id, false);
    go('lot');
  };

  // A toast's "View" button (alerts, staff broadcasts) selects a lot in the store: follow it here.
  useEffect(() => {
    if (selected && !['lot', 'spot', 'save', 'walk'].includes(screen)) go('lot');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const d = dest ? buildingById[dest] : null;
  const lotRanked = selected ? ranked.find((r) => r.lot.id === selected) : undefined;

  // Same grouping and sorting as the map conditions' list (LotResults).
  const groups = useMemo(() => {
    const open = ranked.filter((r) => usable(r) && (!filters.ev || r.lot.capEv > 0));
    const key = d ? sort : 'spaces';
    const sorters = {
      best: (a: Ranked, b: Ranked) => a.score - b.score,
      walk: (a: Ranked, b: Ranked) => (a.walk ?? 0) - (b.walk ?? 0) || b.info.relFree - a.info.relFree,
      spaces: (a: Ranked, b: Ranked) => b.info.relFree - a.info.relFree,
    };
    open.sort(sorters[key]);
    return {
      key,
      open,
      fullOrClosed: ranked.filter((r) => r.info.eligible && (r.lot.closed || r.info.st === 'fu')),
      wrongPermit: ranked.filter((r) => !r.info.eligible && !r.lot.closed),
    };
  }, [ranked, filters.ev, sort, d]);

  const eligible = ranked.filter((r) => r.info.eligible);
  const freeForYou = eligible.filter((r) => !r.lot.closed).reduce((n, r) => n + r.info.relFree, 0);
  const openCount = eligible.filter(usable).length;

  /* ---------- screens ---------- */

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (screen === 'home') {
    const sortedAll = [...ranked].sort(
      (a, b) =>
        Number(usable(b)) - Number(usable(a)) ||
        Number(b.info.eligible) - Number(a.info.eligible) ||
        (d ? (a.walk ?? 0) - (b.walk ?? 0) : b.info.relFree - a.info.relFree),
    );
    body = (
      <>
        <Header
          step="Home"
          title="ParkSmart Campus"
          right={
            <button
              className="pill-btn"
              onClick={() => {
                runDemo();
                setView('list');
                setStack(['home', 'results']);
              }}
              title="Play Harleen's 9:00 AM use case"
            >
              ▶ Demo
            </button>
          }
        />
        <div className="lp-body">
          <p className="lp-mode">
            <span className={`mode-dot${mode === 'live' ? ' live' : ''}`} aria-hidden="true" />
            {mode === 'live' ? 'Live data' : 'Demo mode · simulated data'}
          </p>
          {car && lotById[car.lotId] && (
            <button className="car-card lp-carcard" onClick={() => tab('car')}>
              <Icon d={Ico.car} size={24} />
              <div>
                <b>Your car · {stallLabel(lotById[car.lotId], lotById[car.lotId].stalls[car.stall])}</b>
                <small>
                  {lotById[car.lotId].name} · saved {fmtTime(car.savedAt)} · tap to find
                </small>
              </div>
            </button>
          )}
          <button className="lp-searchbtn" onClick={() => go('search')}>
            <Icon d={Ico.search} size={18} />
            {d ? d.name : 'Where are you going?'}
          </button>
          <div className="chips" aria-label="Parking as">
            {PERMITS.map((p) => (
              <button
                key={p.id}
                className="chip"
                aria-pressed={profile.permit === p.id}
                onClick={() => setProfile({ permit: p.id })}
              >
                {p.label}
              </button>
            ))}
            <button
              className="chip"
              aria-pressed={profile.accessible}
              onClick={() => setProfile({ accessible: !profile.accessible })}
            >
              ♿ Accessible
            </button>
          </div>
          <div className="lp-eyebrow">Campus right now · {fmtTime(minute)}</div>
          <div className="lp-kpis">
            <div>
              <b>{freeForYou}</b>
              <small>{profile.accessible ? 'accessible spaces' : 'spaces'} free for your permit</small>
            </div>
            <div>
              <b>
                {openCount} of {eligible.length}
              </b>
              <small>your lots with space</small>
            </div>
          </div>
          <div className="lp-eyebrow">{d ? `Lots · walk to ${d.name}` : 'Lots'}</div>
          <div className="lp-list">
            {sortedAll.map((r) => (
              <LotCard key={r.lot.id} r={r} onOpen={() => openLot(r.lot.id)} />
            ))}
          </div>
        </div>
      </>
    );
  }

  if (screen === 'search') {
    const items = searchBuildings(query);
    body = (
      <>
        <Header step="Search" title="Choose destination" onBack={back} />
        <div className="lp-body">
          <div className="search-box lp-input">
            <Icon d={Ico.search} size={18} />
            <input
              autoFocus
              type="text"
              aria-label="Building, room or place"
              placeholder="Building, room or place — e.g. Library"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && items[0]) {
                  setDest(items[0].id);
                  go('dest');
                }
              }}
            />
          </div>
          {!query && (
            <div className="chips" aria-label="Popular destinations">
              {QUICK.map((id) => (
                <button
                  key={id}
                  className="chip"
                  aria-pressed={dest === id}
                  onClick={() => {
                    setDest(id);
                    go('dest');
                  }}
                >
                  {buildingById[id].name}
                </button>
              ))}
            </div>
          )}
          <div className="lp-eyebrow">Campus destinations</div>
          {items.length === 0 && <div className="empty">No building matches. Try “Library” or “Bldg A”.</div>}
          <div className="lp-list">
            {items.map((b) => (
              <button
                key={b.id}
                className={`lp-dest${dest === b.id ? ' on' : ''}`}
                onClick={() => {
                  setDest(b.id);
                  go('dest');
                }}
              >
                <Icon d={Ico.pin} size={18} />
                <span>
                  <b>{b.name}</b>
                  <small>{b.code}</small>
                </span>
                <Icon d={Ico.chev} size={18} />
              </button>
            ))}
          </div>
        </div>
      </>
    );
  }

  if (screen === 'dest' && d) {
    const near = ranked.filter((r) => r.info.eligible && !r.lot.closed && r.walk != null && r.walk <= 5);
    const best = groups.open[0];
    const bestFull = best ? forecastFull(best.lot, minute, profile) : null;
    body = (
      <>
        <Header step="Destination" title={d.name} onBack={back} />
        <div className="lp-body">
          <div className="lp-hero">
            <Icon d={Ico.pin} size={26} />
            <div>
              <small>Destination selected</small>
              <b>{d.name}</b>
              <span>{d.code}</span>
            </div>
          </div>
          <dl className="lp-facts">
            <div>
              <dt>Your lots within a 5-min walk</dt>
              <dd>
                {near.length ? near.map((r) => r.lot.name).join(', ') : 'None — nearest lots are further'}
              </dd>
            </div>
            <div>
              <dt>Parking as</dt>
              <dd>
                {PERMIT_LABEL[profile.permit]} permit{profile.accessible ? ' · accessible parking' : ''}
              </dd>
            </div>
            {best && (
              <div>
                <dt>Busy right now</dt>
                <dd>
                  {best.lot.name}:{' '}
                  {bestFull != null
                    ? `usually full by ${fmtTime(bestFull)}`
                    : 'space expected for the next few hours'}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </>
    );
    footer = (
      <button className="btn primary lp-cta" onClick={() => go('results')}>
        Find parking nearby
      </button>
    );
  }

  if (screen === 'filters') {
    body = (
      <>
        <Header step="Filters" title="Filter parking" onBack={back} />
        <div className="lp-body">
          <div className="lp-eyebrow" id="lp-permit">
            I'm parking as
          </div>
          <div className="seg" role="group" aria-labelledby="lp-permit">
            {PERMITS.map((o) => (
              <button
                key={o.id}
                aria-pressed={profile.permit === o.id}
                onClick={() => setProfile({ permit: o.id })}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="lp-eyebrow">Show me</div>
          <div className="switch-row">
            <label htmlFor="lp-acc">
              <span className="isa" aria-hidden="true">
                ♿
              </span>
              I need accessible parking
            </label>
            <input
              id="lp-acc"
              type="checkbox"
              className="toggle"
              checked={profile.accessible}
              onChange={(e) => setProfile({ accessible: e.target.checked })}
            />
          </div>
          <div className="switch-row">
            <label htmlFor="lp-ev">EV charging</label>
            <input
              id="lp-ev"
              type="checkbox"
              className="toggle"
              checked={filters.ev}
              onChange={() => toggleFilter('ev')}
            />
          </div>
          <div className="switch-row">
            <label htmlFor="lp-full">Hide full & closed</label>
            <input
              id="lp-full"
              type="checkbox"
              className="toggle"
              checked={filters.hideFull}
              onChange={() => toggleFilter('hideFull')}
            />
          </div>
          <div className="lp-eyebrow">Sort by</div>
          <div className="sort" role="group" aria-label="Sort lots">
            {d && (
              <>
                <button aria-pressed={groups.key === 'best'} onClick={() => setSort('best')}>
                  Best match
                </button>
                <button aria-pressed={groups.key === 'walk'} onClick={() => setSort('walk')}>
                  Closest
                </button>
              </>
            )}
            <button aria-pressed={groups.key === 'spaces'} onClick={() => setSort('spaces')}>
              Most spaces
            </button>
          </div>
        </div>
      </>
    );
    footer = (
      <button className="btn primary lp-cta" onClick={back}>
        Show {groups.open.length} {groups.open.length === 1 ? 'lot' : 'lots'}
      </button>
    );
  }

  if (screen === 'results') {
    const rec = d && groups.key === 'best' ? groups.open[0] : null;
    const label = { best: 'best match', walk: 'walking time', spaces: 'most spaces' }[groups.key];
    body = (
      <>
        <Header
          step="Results"
          title={d ? `Parking near ${d.name}` : 'All lots for your permit'}
          onBack={back}
          right={
            <button className="lp-iconbtn" onClick={() => go('filters')} aria-label="Filters and sort">
              <Icon d={Ico.filter} />
            </button>
          }
        />
        <div className="lp-body" aria-live="polite">
          <div className="chips">
            <span className="chip lp-static" aria-pressed="true">
              {PERMIT_LABEL[profile.permit]}
            </span>
            {profile.accessible && (
              <span className="chip lp-static" aria-pressed="true">
                ♿ Accessible
              </span>
            )}
            {filters.ev && (
              <span className="chip lp-static" aria-pressed="true">
                EV
              </span>
            )}
            <button className="chip" onClick={() => go('filters')}>
              Edit filters
            </button>
          </div>
          <div className="lp-sub">
            {groups.open.length} {groups.open.length === 1 ? 'lot' : 'lots'} with space · sorted by {label}
          </div>
          {!d && <div className="empty">Choose a destination to rank lots by walking time.</div>}
          {groups.open.length === 0 && (
            <div className="empty">
              <b>No open lots match right now.</b>
              <br />
              {filters.ev ? 'Turn off the EV filter, or ' : ''}try a different permit type, or check back in a
              few minutes.
            </div>
          )}
          <div className="lp-list">
            {groups.open.map((r) => (
              <LotCard
                key={r.lot.id}
                r={r}
                onOpen={() => openLot(r.lot.id)}
                flag={rec && r === rec ? 'Best match' : undefined}
              />
            ))}
          </div>
          {!filters.hideFull && groups.fullOrClosed.length > 0 && (
            <>
              <div className="lp-eyebrow">Full or closed · {groups.fullOrClosed.length}</div>
              <div className="lp-list">
                {groups.fullOrClosed.map((r) => (
                  <LotCard key={r.lot.id} r={r} onOpen={() => openLot(r.lot.id)} />
                ))}
              </div>
            </>
          )}
          {groups.wrongPermit.length > 0 && (
            <>
              <div className="lp-eyebrow">Not for your permit · {groups.wrongPermit.length}</div>
              <div className="lp-list">
                {groups.wrongPermit.map((r) => (
                  <LotCard key={r.lot.id} r={r} onOpen={() => openLot(r.lot.id)} />
                ))}
              </div>
            </>
          )}
        </div>
      </>
    );
  }

  if (screen === 'lot' && lotRanked) {
    const { lot, info } = lotRanked;
    const pct = lot.closed ? 0 : Math.round(100 * (1 - info.relFree / (info.relCap || 1)));
    const full = forecastFull(lot, minute, profile);
    const alt = ranked.filter((x) => x.lot.id !== lot.id && usable(x)).sort((a, b) => a.score - b.score)[0];
    const notes = broadcasts.filter((b) => b.lotId === lot.id);
    const canPark = !lot.closed && info.eligible;
    body = (
      <>
        <Header step="Lot details" title={lot.name} onBack={back} />
        <div className="lp-body">
          <div className="detail-head">
            <span className={`lotmark lm-${info.st}`}>{lot.id}</span>
            <div>
              <h2>{lot.name}</h2>
              <p>{lot.rate}</p>
            </div>
            <div style={{ marginLeft: 'auto' }}>
              <StatusBadge st={info.st} />
            </div>
          </div>
          {lot.closed && (
            <div className="alert bad">
              <StatusIcon st="cl" size={18} />
              <div>
                <b>Temporarily closed</b>
                {lot.closure ?? 'This lot is closed.'}
              </div>
            </div>
          )}
          {!lot.closed && !info.eligible && (
            <div className="alert warn">
              <StatusIcon st="li" size={18} />
              <div>
                <b>You can't park here with a {PERMIT_LABEL[profile.permit]} permit</b>
                {ineligibleReason(lot)}. Vehicles without one may be ticketed.
              </div>
            </div>
          )}
          {notes.map((b) => (
            <div key={b.id} className={`alert ${b.severity}`}>
              <StatusIcon st={b.severity === 'bad' ? 'fu' : b.severity === 'warn' ? 'li' : 'av'} size={18} />
              <div>
                <b>{b.title}</b>
                {b.body}
              </div>
            </div>
          ))}
          {!lot.closed && (
            <>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 12 }}>
                <span className="big">{info.relFree}</span>
                <span style={{ color: 'var(--muted)' }}>
                  of {info.relCap} {profile.accessible ? 'accessible spaces' : 'spaces'} free
                </span>
              </div>
              <div className="capbar" aria-hidden="true">
                <i style={{ width: `${pct}%`, background: `var(--${statusVar(info.st)})` }} />
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{pct}% full · live</div>
            </>
          )}
          <dl className="stats">
            <div>
              <dt>Walk to {d ? d.code : 'destination'}</dt>
              <dd>
                {d && lotRanked.walk != null
                  ? `${lotRanked.walk} min · ${lotRanked.metres} m`
                  : 'Set a destination'}
              </dd>
            </div>
            <div>
              <dt>Permit</dt>
              <dd>{lot.permits.map((p) => PERMIT_LABEL[p]).join(', ')}</dd>
            </div>
            <div>
              <dt>Accessible</dt>
              <dd>{lot.closed ? `${lot.capAcc} stalls` : `${info.freeAcc} of ${lot.capAcc} free`}</dd>
            </div>
            <div>
              <dt>EV charging</dt>
              <dd>
                {lot.capEv
                  ? lot.closed
                    ? `${lot.capEv} stalls`
                    : `${info.freeEv} of ${lot.capEv} free`
                  : 'None'}
              </dd>
            </div>
            <div>
              <dt>Hours</dt>
              <dd>{lot.hours}</dd>
            </div>
            <div>
              <dt>Visitors</dt>
              <dd>{lot.permits.includes('visitor') ? 'Yes · pay by plate' : 'No'}</dd>
            </div>
          </dl>
          {!lot.closed && (
            <>
              <div className={`alert ${full != null ? 'warn' : 'info'}`}>
                <StatusIcon st={full != null ? 'li' : 'av'} size={18} />
                <div>
                  {full != null ? (
                    <>
                      <b>Usually full by {fmtTime(full)}</b>
                      Arrive before then{alt ? `, or keep ${alt.lot.name} as a backup` : ''}.
                    </>
                  ) : (
                    <>
                      <b>Space expected through {fmtTime(minute + 180)}</b>
                      Based on typical weekday patterns.
                    </>
                  )}
                </div>
              </div>
              <OccupancySpark lot={lot} info={info} minute={minute} accessible={profile.accessible} />
            </>
          )}
        </div>
      </>
    );
    footer = (
      <div className="lp-footer-row">
        <button
          className="btn"
          disabled={lot.closed || !d}
          title={d ? undefined : 'Set a destination first'}
          onClick={() => {
            setWalkFrom('lot');
            go('walk');
          }}
        >
          Walking route
        </button>
        <button className="btn primary" disabled={!canPark} onClick={() => go('spot')}>
          Find a spot
        </button>
      </div>
    );
  }

  if (screen === 'spot' && lotRanked) {
    const lot = lotRanked.lot;
    const idx = suggestStall(lot.id);
    const s = lot.stalls[idx];
    const free = !occ[lot.id]?.[idx];
    body = (
      <>
        <Header step="Your spot" title={`${lot.name} · ${stallLabel(lot, s)}`} onBack={back} />
        <div className="lp-body">
          <div className="lp-spot">
            <small>{d ? `Best free spot for ${d.name}` : 'Suggested free spot'}</small>
            <div className="lp-spot-t">
              <b>{stallLabel(lot, s)}</b>
              <span>
                {lot.name} · Row {s.row + 1} · Stall {s.num}
              </span>
            </div>
            <div className="lp-tags">
              {s.type === 'acc' && <span className="lp-tag">♿ Accessible</span>}
              {s.type === 'ev' && <span className="lp-tag">EV charging</span>}
              {d && lotRanked.walk != null && <span className="lp-tag">{lotRanked.walk}-min walk</span>}
              <span className="lp-tag">
                {free ? 'Free right now' : 'Just taken — pick another when you arrive'}
              </span>
            </div>
          </div>
          <Steps steps={stallSteps(lot, s)} title="How to find it" />
          <p className="lp-sub">
            Spaces change quickly. If this stall is taken, park in any free stall and save that one.
          </p>
        </div>
      </>
    );
    footer = (
      <button
        className="btn primary lp-cta"
        onClick={() => {
          setPick({ row: s.row, num: s.num });
          go('save');
        }}
      >
        I've parked — save my spot
      </button>
    );
  }

  if (screen === 'save' && lotRanked) {
    const lot = lotRanked.lot;
    const sug = lot.stalls[suggestStall(lot.id)];
    const cur = pick ?? { row: sug.row, num: sug.num };
    const idx = Math.min(lot.cap - 1, cur.row * lot.per + (cur.num - 1));
    const s = lot.stalls[idx];
    body = (
      <>
        <Header step="Save spot" title="Save your parking" onBack={back} />
        <div className="lp-body">
          <div className="alert info">
            <Icon d={Ico.car} size={18} />
            <div>
              <b>Check the row and stall painted on the ground</b>
              Change them if you parked somewhere else.
            </div>
          </div>
          <div className="lp-spot-t" style={{ margin: '14px 0 4px' }}>
            <b>{stallLabel(lot, s)}</b>
            <span>
              {lot.name} · parked at {fmtTime(minute)}
            </span>
          </div>
          <div className="lp-pick">
            <label>
              Row
              <select
                aria-label="Row"
                value={cur.row}
                onChange={(e) => {
                  const row = +e.target.value;
                  setPick((p) => ({ num: (p ?? cur).num, row }));
                }}
              >
                {Array.from({ length: lot.rows }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Stall
              <select
                aria-label="Stall"
                value={cur.num}
                onChange={(e) => {
                  const num = +e.target.value;
                  setPick((p) => ({ row: (p ?? cur).row, num }));
                }}
              >
                {Array.from({ length: lot.per }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="lp-tags">
            {s.type === 'acc' && <span className="lp-tag">♿ Accessible stall</span>}
            {s.type === 'ev' && <span className="lp-tag">EV charging stall</span>}
          </div>
          <div className="switch-row">
            <label htmlFor="lp-alerts">Parking alerts for my permit</label>
            <input
              id="lp-alerts"
              type="checkbox"
              className="toggle"
              checked={alertsOn}
              onChange={(e) => setAlertsOn(e.target.checked)}
            />
          </div>
        </div>
      </>
    );
    footer = (
      <button
        className="btn primary lp-cta"
        onClick={() => {
          saveCar(lot.id, idx);
          selectLot(null);
          setPick(null);
          if (d) {
            setWalkFrom('car');
            setStack(['home', 'walk']);
          } else setStack(['home']);
        }}
      >
        <Icon d={Ico.check} size={18} /> Save spot
      </button>
    );
  }

  if (screen === 'walk' && d) {
    let route = null;
    let from = '';
    if (walkFrom === 'car' && car && lotById[car.lotId]) {
      const lot = lotById[car.lotId];
      const s = lot.stalls[car.stall];
      route = routeTo(s.x, s.z, d);
      from = `${lot.name} · ${stallLabel(lot, s)}`;
    } else if (lotRanked) {
      route = lotToBuilding(lotRanked.lot, d);
      from = lotRanked.lot.name;
    }
    body = (
      <>
        <Header step="Walking" title={`Walk to ${d.name}`} onBack={back} />
        <div className="lp-body">
          {route ? (
            <>
              <div className="lp-hero">
                <Icon d={Ico.walk} size={26} />
                <div>
                  <small>From {from}</small>
                  <b>
                    {route.minutes} min · {Math.round(route.metres / 10) * 10} m
                  </b>
                  <span>Step-free footpaths</span>
                </div>
              </div>
              <Steps steps={walkingSteps(route.pts, { name: d.name, rect: d, id: d.id })} title="All steps" />
            </>
          ) : (
            <div className="empty">No walking route found.</div>
          )}
        </div>
      </>
    );
    footer = (
      <button className="btn primary lp-cta" onClick={() => tab('home')}>
        Done
      </button>
    );
  }

  if (screen === 'car') {
    const lot = car ? lotById[car.lotId] : undefined;
    const s = lot && car ? lot.stalls[car.stall] : undefined;
    const fromB = buildingById[dest ?? 'stu'];
    const r = s ? routeTo(s.x, s.z, fromB) : null;
    body = (
      <>
        <Header step="Find my car" title="Your car" onBack={stack.length > 1 ? back : undefined} />
        <div className="lp-body">
          {lot && s && car ? (
            <>
              <div className="lp-spot">
                <small>Car saved · parked {fmtTime(car.savedAt)}</small>
                <div className="lp-spot-t">
                  <b>{stallLabel(lot, s)}</b>
                  <span>
                    {lot.name} · Row {s.row + 1} · Stall {s.num}
                  </span>
                </div>
                <div className="lp-tags">
                  {r && <span className="lp-tag">{r.minutes}-min walk</span>}
                  {s.type === 'acc' && <span className="lp-tag">♿ Accessible stall</span>}
                </div>
              </div>
              {r && (
                <Steps
                  steps={walkingSteps([...r.pts].reverse(), {
                    name: `${lot.name}, row ${s.row + 1}, stall ${s.num}`,
                  })}
                  title={`From ${fromB.name} to your car`}
                />
              )}
              <Steps steps={stallSteps(lot, s).slice(1)} title="In the lot" />
            </>
          ) : (
            <div className="empty">
              <b>No spot saved yet.</b>
              <br />
              Open a lot, choose Find a spot, then save it after you park.
            </div>
          )}
        </div>
      </>
    );
    if (car)
      footer = (
        <button
          className="btn lp-cta"
          onClick={() => {
            clearCar();
            tab('home');
          }}
        >
          I've left — clear saved spot
        </button>
      );
  }

  if (screen === 'profile') {
    body = (
      <>
        <Header step="Profile" title="Your parking profile" onBack={back} />
        <div className="lp-body">
          <div className="lp-eyebrow" id="lp-permit2">
            I'm parking as
          </div>
          <div className="seg" role="group" aria-labelledby="lp-permit2">
            {PERMITS.map((o) => (
              <button
                key={o.id}
                aria-pressed={profile.permit === o.id}
                onClick={() => setProfile({ permit: o.id })}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="switch-row">
            <label htmlFor="lp-acc2">
              <span className="isa" aria-hidden="true">
                ♿
              </span>
              I need accessible parking
            </label>
            <input
              id="lp-acc2"
              type="checkbox"
              className="toggle"
              checked={profile.accessible}
              onChange={(e) => setProfile({ accessible: e.target.checked })}
            />
          </div>
          <div className="switch-row">
            <label htmlFor="lp-alerts2">Parking alerts for my permit</label>
            <input
              id="lp-alerts2"
              type="checkbox"
              className="toggle"
              checked={alertsOn}
              onChange={(e) => setAlertsOn(e.target.checked)}
            />
          </div>
        </div>
      </>
    );
  }

  // A screen whose data disappeared (e.g. the destination was cleared): fall back to home.
  useEffect(() => {
    if (body === null) setStack(['home']);
  });

  const activeTab: Tab =
    screen === 'car' ? 'car' : screen === 'profile' ? 'profile' : screen === 'search' ? 'search' : 'home';
  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: 'home', label: 'Home', icon: Ico.home },
    { id: 'search', label: 'Search', icon: Ico.search },
    { id: 'car', label: 'My car', icon: Ico.car },
    { id: 'profile', label: 'Profile', icon: Ico.user },
  ];

  return (
    <section className="lp-phone" aria-label="Parking finder (list view)">
      <div className="lp-scroll" key={stack.join('/')}>
        {body}
      </div>
      {footer && <div className="lp-footer">{footer}</div>}
      <nav className="lp-tabs" aria-label="Sections">
        {tabs.map((t) => (
          <button key={t.id} aria-current={activeTab === t.id ? 'page' : undefined} onClick={() => tab(t.id)}>
            <Icon d={t.icon} size={20} />
            {t.label}
          </button>
        ))}
      </nav>
    </section>
  );
}
