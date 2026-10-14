import { PERMIT_LABEL } from '../../data/campus';
import { useRanked } from '../../hooks/useRanked';
import { forecastFull, ineligibleReason, usable, type Ranked } from '../../lib/ranking';
import { fmtTime } from '../../lib/time';
import { buildingById, useParkStore } from '../../store/useParkStore';
import { StatusBadge } from './Status';
import { STATUS_NAME } from '../../data/campus';

function LotRow({ r, showWalk }: { r: Ranked; showWalk: boolean }) {
  const selectLot = useParkStore((s) => s.selectLot);
  const profile = useParkStore((s) => s.profile);
  const evFilter = useParkStore((s) => s.filters.ev);
  const { lot, info } = r;
  const sub: string[] = [];
  if (lot.closed) sub.push('Temporarily closed');
  else if (!info.eligible) sub.push(ineligibleReason(lot));
  else if (profile.accessible) sub.push(`${info.freeAcc} accessible · ${info.free} regular`);
  else sub.push(lot.permits.map((p) => PERMIT_LABEL[p]).join(' + '));
  if (showWalk && r.walk != null) sub.push(`${r.walk} min walk`);
  if (evFilter && lot.capEv) sub.push(`${info.freeEv} EV free`);
  return (
    <button
      className={`row${!info.eligible || lot.closed ? ' dim' : ''}`}
      onClick={() => selectLot(lot.id)}
      aria-label={`${lot.name}, ${STATUS_NAME[info.st]}, ${info.relFree} spaces${r.walk != null ? `, ${r.walk} minute walk` : ''}`}
    >
      <span className={`lotmark lm-${info.st}`}>{lot.id}</span>
      <span className="row-main">
        <span className="row-name">
          {lot.name} <StatusBadge st={info.st} />
        </span>
        <span className="row-sub">{sub.join(' · ')}</span>
      </span>
      <span className="row-right">
        {lot.closed ? (
          '—'
        ) : (
          <>
            <b>{info.relFree}</b>
            {profile.accessible ? 'acc. free' : 'free'}
          </>
        )}
      </span>
    </button>
  );
}

export function LotResults() {
  const ranked = useRanked();
  const dest = useParkStore((s) => s.dest);
  const sort = useParkStore((s) => s.sort);
  const setSort = useParkStore((s) => s.setSort);
  const filters = useParkStore((s) => s.filters);
  const toggleFilter = useParkStore((s) => s.toggleFilter);
  const selectLot = useParkStore((s) => s.selectLot);
  const profile = useParkStore((s) => s.profile);
  const minute = useParkStore((s) => s.clock.minute);
  const d = dest ? buildingById[dest] : null;

  const open = ranked.filter((r) => usable(r) && (!filters.ev || r.lot.capEv > 0));
  const fullOrClosed = ranked.filter((r) => r.info.eligible && (r.lot.closed || r.info.st === 'fu'));
  const wrongPermit = ranked.filter((r) => !r.info.eligible && !r.lot.closed);
  const key = d ? sort : 'spaces';
  const sorters = {
    best: (a: Ranked, b: Ranked) => a.score - b.score,
    walk: (a: Ranked, b: Ranked) => (a.walk ?? 0) - (b.walk ?? 0) || b.info.relFree - a.info.relFree,
    spaces: (a: Ranked, b: Ranked) => b.info.relFree - a.info.relFree,
  };
  open.sort(sorters[key]);
  const showRec = !!d && key === 'best' && open.length > 0;
  const rec = showRec ? open[0] : null;
  const recFull = rec ? forecastFull(rec.lot, minute, profile) : null;

  return (
    <div aria-live="polite">
      <div className="toolbar">
        <div className="eyebrow">{d ? `Parking for ${d.name}` : 'All lots for your permit'}</div>
        <div className="sort" role="group" aria-label="Sort lots">
          {d && (
            <>
              <button aria-pressed={key === 'best'} onClick={() => setSort('best')}>
                Best match
              </button>
              <button aria-pressed={key === 'walk'} onClick={() => setSort('walk')}>
                Closest
              </button>
            </>
          )}
          <button aria-pressed={key === 'spaces'} onClick={() => setSort('spaces')}>
            Most spaces
          </button>
        </div>
      </div>
      <div className="chips" style={{ margin: '0 0 10px' }}>
        <button className="chip" aria-pressed={filters.ev} onClick={() => toggleFilter('ev')}>
          EV charging
        </button>
        <button className="chip" aria-pressed={filters.hideFull} onClick={() => toggleFilter('hideFull')}>
          Hide full & closed
        </button>
      </div>

      {open.length === 0 && (
        <div className="empty">
          <b>No open lots match right now.</b>
          <br />
          {filters.ev ? 'Turn off the EV filter, or ' : ''}try a different permit type, or check back in a few
          minutes.
        </div>
      )}

      {!d && open.length > 0 && (
        <div className="empty" style={{ marginBottom: 10 }}>
          Pick a destination above to rank lots by walking time.
        </div>
      )}

      {rec && (
        <button className="rec" onClick={() => selectLot(rec.lot.id)}>
          <div className="rec-top">
            <span className="rec-flag">Recommended</span>
            <StatusBadge st={rec.info.st} />
          </div>
          <div className="rec-body">
            <span className={`lotmark lm-${rec.info.st}`}>{rec.lot.id}</span>
            <div className="metric">
              <div className="big">{rec.info.relFree}</div>
              <small>{profile.accessible ? 'accessible spaces' : 'spaces free'}</small>
            </div>
            <div className="metric">
              <div className="big">
                {rec.walk}
                <span className="unit"> min</span>
              </div>
              <small>walk · {rec.metres} m</small>
            </div>
          </div>
          <div className="rec-note">
            {recFull != null ? (
              <>
                Usually fills by <b>{fmtTime(recFull)}</b> on weekdays.
              </>
            ) : (
              'Space usually lasts for the next few hours.'
            )}{' '}
            {rec.lot.rate}.
          </div>
        </button>
      )}

      {(rec ? open.slice(1) : open).length > 0 && (
        <>
          {rec && <div className="group-h">Alternatives</div>}
          <div className="list">
            {(rec ? open.slice(1) : open).map((r) => (
              <LotRow key={r.lot.id} r={r} showWalk={!!d} />
            ))}
          </div>
        </>
      )}

      {!filters.hideFull && fullOrClosed.length > 0 && (
        <>
          <div className="group-h">
            <span>Full or closed</span>
            <span>{fullOrClosed.length}</span>
          </div>
          <div className="list">
            {fullOrClosed.map((r) => (
              <LotRow key={r.lot.id} r={r} showWalk={!!d} />
            ))}
          </div>
        </>
      )}

      {wrongPermit.length > 0 && (
        <>
          <div className="group-h">
            <span>Not for your permit</span>
            <span>{wrongPermit.length}</span>
          </div>
          <div className="list">
            {wrongPermit.map((r) => (
              <LotRow key={r.lot.id} r={r} showWalk={!!d} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
