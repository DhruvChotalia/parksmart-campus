import { PERMIT_LABEL } from '../../data/campus';
import { useRanked } from '../../hooks/useRanked';
import { forecastFull, ineligibleReason, usable } from '../../lib/ranking';
import { fmtTime } from '../../lib/time';
import { buildingById, useParkStore } from '../../store/useParkStore';
import { OccupancySpark } from './OccupancySpark';
import { StatusBadge, StatusIcon, statusVar } from './Status';

export function LotDetail({ lotId }: { lotId: string }) {
  const ranked = useRanked();
  const r = ranked.find((x) => x.lot.id === lotId);
  const dest = useParkStore((s) => s.dest);
  const profile = useParkStore((s) => s.profile);
  const minute = useParkStore((s) => s.clock.minute);
  const broadcasts = useParkStore((s) => s.broadcasts);
  const selectLot = useParkStore((s) => s.selectLot);
  const startPick = useParkStore((s) => s.startPick);
  const focusOn = useParkStore((s) => s.focusOn);
  if (!r) return null;
  const { lot, info } = r;
  const d = dest ? buildingById[dest] : null;
  const pct = lot.closed ? 0 : Math.round(100 * (1 - info.relFree / (info.relCap || 1)));
  const full = forecastFull(lot, minute, profile);
  const alt = ranked.filter((x) => x.lot.id !== lot.id && usable(x)).sort((a, b) => a.score - b.score)[0];
  const notes = broadcasts.filter((b) => b.lotId === lot.id);

  return (
    <div>
      <button className="back" onClick={() => selectLot(null)}>
        ‹ All lots
      </button>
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
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 16 }}>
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
          <dd>{d && r.walk != null ? `${r.walk} min · ${r.metres} m` : 'Set a destination'}</dd>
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

      <div className="actions">
        <button
          className="btn primary"
          disabled={lot.closed}
          onClick={() => (d ? selectLot(lot.id, true) : focusOn(lot.cx, lot.cz, 150))}
        >
          {d ? 'Walking route' : 'Show on map'}
        </button>
        <button className="btn" disabled={lot.closed || !info.eligible} onClick={() => startPick(lot.id)}>
          Save my spot
        </button>
      </div>
    </div>
  );
}
