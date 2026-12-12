import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SimClockControl, Toasts } from '../components/hud/MapHud';
import { StatusBadge, statusVar } from '../components/panel/Status';
import { PERMIT_LABEL } from '../data/campus';
import type { LotPatch } from '../data/source';
import { lotInfo } from '../lib/ranking';
import { fmtTime } from '../lib/time';
import { useParkStore } from '../store/useParkStore';
import type { Lot, Permit, Severity } from '../types';

const STAFF_VIEW = { permit: 'student' as const, accessible: false };
const PRESETS = [
  { label: '7:30 AM · quiet', minute: 450 },
  { label: '8:45 AM · rush', minute: 525 },
  { label: '10:30 AM · peak', minute: 630 },
  { label: '1:00 PM · lunch', minute: 780 },
  { label: '6:30 PM · evening', minute: 1110 },
];
const SPEEDS = [
  { label: 'Real time', value: 1 / 60 },
  { label: '1 min / sec', value: 1 },
  { label: '2.4 min / sec', value: 2.4 },
  { label: '5 min / sec', value: 5 },
  { label: '10 min / sec', value: 10 },
];
const ALL_PERMITS: Permit[] = ['student', 'staff', 'visitor', 'accessible'];

function EditLotModal({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const source = useParkStore((s) => s.source);
  const toast = useParkStore((s) => s.toast);
  const [permits, setPermits] = useState<Permit[]>(lot.permits);
  const [rate, setRate] = useState(lot.rate);
  const [hours, setHours] = useState(lot.hours);
  const [closed, setClosed] = useState(lot.closed);
  const [closure, setClosure] = useState(lot.closure ?? '');
  const [demand, setDemand] = useState(lot.demand);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const save = async () => {
    if (!permits.length) {
      toast({ title: 'Choose at least one permit type', severity: 'warn' });
      return;
    }
    setBusy(true);
    const patch: LotPatch = {
      permits,
      rate,
      hours,
      closed,
      closure: closed ? closure || 'Temporarily closed.' : null,
      demand,
    };
    try {
      await source?.updateLot(lot.id, patch);
      toast({ title: `${lot.name} updated`, severity: 'ok' });
      onClose();
    } catch (e) {
      toast({
        title: 'Could not save changes',
        body: e instanceof Error ? e.message : String(e),
        severity: 'bad',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div
        className="card modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="edit-title">Edit {lot.name}</h3>
        <div className="field">
          Permits allowed
          <div className="checks">
            {ALL_PERMITS.map((p) => (
              <label key={p}>
                <input
                  type="checkbox"
                  checked={permits.includes(p)}
                  onChange={(e) =>
                    setPermits(e.target.checked ? [...permits, p] : permits.filter((x) => x !== p))
                  }
                />
                {PERMIT_LABEL[p]}
              </label>
            ))}
          </div>
        </div>
        <label className="field">
          Rate shown to drivers
          <input value={rate} onChange={(e) => setRate(e.target.value)} />
        </label>
        <label className="field">
          Hours
          <input value={hours} onChange={(e) => setHours(e.target.value)} />
        </label>
        <label className="field">
          Typical demand (simulator), 0–1.6
          <input
            type="number"
            min={0}
            max={1.6}
            step={0.05}
            value={demand}
            onChange={(e) => setDemand(+e.target.value)}
          />
        </label>
        <div className="switch-row" style={{ margin: '4px 0 10px' }}>
          <label htmlFor="closed-toggle">Lot is temporarily closed</label>
          <input
            id="closed-toggle"
            type="checkbox"
            className="toggle"
            checked={closed}
            onChange={(e) => setClosed(e.target.checked)}
          />
        </div>
        {closed && (
          <label className="field">
            Closure note for drivers
            <textarea
              value={closure}
              onChange={(e) => setClosure(e.target.value)}
              placeholder="Closed for snow clearing until 2 PM. Use Lot P4."
            />
          </label>
        )}
        <div className="inline" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

function BroadcastForm() {
  const source = useParkStore((s) => s.source);
  const lots = useParkStore((s) => s.lots);
  const toast = useParkStore((s) => s.toast);
  const [lotId, setLotId] = useState('');
  const [severity, setSeverity] = useState<Severity>('warn');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        try {
          await source?.postBroadcast({
            lotId: lotId || null,
            title: title.trim(),
            body: body.trim(),
            severity,
          });
          setTitle('');
          setBody('');
        } catch (err) {
          toast({
            title: 'Could not send alert',
            body: err instanceof Error ? err.message : String(err),
            severity: 'bad',
          });
        }
      }}
    >
      <div className="inline" style={{ alignItems: 'stretch' }}>
        <label className="field" style={{ flex: 1 }}>
          Lot
          <select value={lotId} onChange={(e) => setLotId(e.target.value)}>
            <option value="">All drivers</option>
            {lots.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field" style={{ flex: 1 }}>
          Type
          <select value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
            <option value="info">Information</option>
            <option value="warn">Warning</option>
            <option value="bad">Closure / urgent</option>
            <option value="ok">Good news</option>
          </select>
        </label>
      </div>
      <label className="field">
        Headline
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Lot P3 entrance blocked until 10 AM"
          required
          maxLength={80}
        />
      </label>
      <label className="field">
        Details
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Use the Lot P3 entrance from Premier Davis Blvd."
          maxLength={240}
        />
      </label>
      <button className="btn primary" type="submit" style={{ width: '100%' }}>
        Send to drivers
      </button>
    </form>
  );
}

export default function AdminPage() {
  const source = useParkStore((s) => s.source);
  const mode = useParkStore((s) => s.mode);
  const phase = useParkStore((s) => s.phase);
  const lots = useParkStore((s) => s.lots);
  const occ = useParkStore((s) => s.occ);
  const clock = useParkStore((s) => s.clock);
  const setClock = useParkStore((s) => s.setClock);
  const broadcasts = useParkStore((s) => s.broadcasts);
  const toast = useParkStore((s) => s.toast);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [editing, setEditing] = useState<Lot | null>(null);

  useEffect(() => {
    if (source && phase === 'ready') source.isAdmin().then(setAdmin, () => setAdmin(false));
  }, [source, phase]);

  const rows = useMemo(
    () =>
      lots.map((lot) => {
        const i = lotInfo(lot, occ[lot.id], STAFF_VIEW);
        const free = i.free + i.freeAcc;
        return { lot, i, free, pct: lot.closed ? 0 : Math.round(100 * (1 - free / Math.max(1, lot.cap))) };
      }),
    [lots, occ],
  );
  const open = rows.filter((r) => !r.lot.closed);
  const totalFree = open.reduce((a, r) => a + r.free, 0);
  const totalCap = open.reduce((a, r) => a + r.lot.cap, 0);
  const fullCount = rows.filter((r) => r.i.st === 'fu').length;
  const closedCount = rows.filter((r) => r.lot.closed).length;

  const fill = async (lotId: string, f: number) => {
    try {
      await source?.setOccupancy(lotId, f);
    } catch (e) {
      toast({
        title: 'Could not set occupancy',
        body: e instanceof Error ? e.message : String(e),
        severity: 'bad',
      });
    }
  };

  return (
    <div className="admin">
      <div className="admin-inner">
        <div className="admin-head">
          <Link to="/" className="sign" aria-label="Back to the parking app">
            P
          </Link>
          <div>
            <h1>Staff console</h1>
            <div
              style={{ color: 'var(--muted)', fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}
            >
              <span className={`mode-dot${mode === 'live' ? ' live' : ''}`} aria-hidden="true" />
              {mode === 'live'
                ? 'Connected to live database'
                : 'Demo mode · changes stay in this browser tab'}
            </div>
          </div>
          <div className="spacer" />
          <Link to="/" className="btn">
            ‹ Driver app
          </Link>
        </div>

        {admin === false && (
          <div className="notice">
            <b>You're signed in without staff access.</b> You can view live numbers, but changes will be
            rejected. To make this device a staff account, copy your user id{' '}
            <code>{(source as { currentUserId?: string } | null)?.currentUserId ?? '(not signed in)'}</code>{' '}
            and run <code>insert into staff (user_id) values ('…');</code> in the Supabase SQL editor.
          </div>
        )}

        <div className="kpis">
          <div className="card kpi">
            <small>Free spaces</small>
            <div className="big">{totalFree}</div>
            <small style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>
              of {totalCap} in open lots
            </small>
          </div>
          <div className="card kpi">
            <small>Campus occupancy</small>
            <div className="big">{totalCap ? Math.round(100 * (1 - totalFree / totalCap)) : 0}%</div>
          </div>
          <div className="card kpi">
            <small>Lots full</small>
            <div className="big" style={{ color: fullCount ? 'var(--bad)' : undefined }}>
              {fullCount}
            </div>
          </div>
          <div className="card kpi">
            <small>Lots closed</small>
            <div className="big">{closedCount}</div>
          </div>
        </div>

        <div className="admin-grid">
          <div style={{ display: 'grid', gap: 16 }}>
            <section className="card section">
              <h2>
                Lots{' '}
                <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
                  {fmtTime(clock.minute)}
                </span>
              </h2>
              <div className="table-wrap">
                <table className="lots">
                  <thead>
                    <tr>
                      <th>Lot</th>
                      <th>Status</th>
                      <th>Occupancy</th>
                      <th>Permits</th>
                      <th>Set level</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ lot, i, free, pct }) => (
                      <tr key={lot.id}>
                        <td>
                          <b>{lot.name}</b>
                          <div style={{ fontSize: 12, color: 'var(--muted)' }}>{lot.cap} stalls</div>
                        </td>
                        <td>
                          <StatusBadge st={i.st} />
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span className="occbar">
                            <i style={{ width: `${pct}%`, background: `var(--${statusVar(i.st)})` }} />
                          </span>
                          {lot.closed ? '—' : `${pct}% · ${free} free`}
                        </td>
                        <td style={{ fontSize: 12 }}>{lot.permits.map((p) => PERMIT_LABEL[p]).join(', ')}</td>
                        <td>
                          <select
                            aria-label={`Set ${lot.name} occupancy`}
                            disabled={lot.closed}
                            value=""
                            onChange={(e) => e.target.value && fill(lot.id, +e.target.value)}
                            style={{
                              font: 'inherit',
                              padding: '4px 6px',
                              borderRadius: 8,
                              border: '1px solid var(--line)',
                              background: 'var(--panel)',
                              color: 'var(--ink)',
                            }}
                          >
                            <option value="">Override…</option>
                            <option value="0">Empty</option>
                            <option value="0.5">Half full</option>
                            <option value="0.92">Almost full</option>
                            <option value="1">Full</option>
                          </select>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button
                            className="btn small"
                            onClick={() =>
                              source
                                ?.updateLot(
                                  lot.id,
                                  lot.closed
                                    ? { closed: false, closure: null }
                                    : { closed: true, closure: 'Temporarily closed by parking services.' },
                                )
                                .catch((e) =>
                                  toast({
                                    title: 'Could not update lot',
                                    body: String(e.message ?? e),
                                    severity: 'bad',
                                  }),
                                )
                            }
                          >
                            {lot.closed ? 'Reopen' : 'Close'}
                          </button>{' '}
                          <button className="btn small" onClick={() => setEditing(lot)}>
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            <section className="card section">
              <h2>Simulation clock</h2>
              <SimClockControl />
              <div className="field" style={{ marginTop: 12 }}>
                Speed
                <select value={clock.speed} onChange={(e) => setClock({ speed: +e.target.value })}>
                  {SPEEDS.map((s) => (
                    <option key={s.label} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">Jump to a test scenario</div>
              <div className="chips" style={{ marginTop: 0 }}>
                {PRESETS.map((p) => (
                  <button key={p.minute} className="chip" onClick={() => setClock({ minute: p.minute })}>
                    {p.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="card section">
              <h2>Send an alert</h2>
              <BroadcastForm />
              <div style={{ marginTop: 14 }}>
                {broadcasts.length === 0 && <div className="empty">No active alerts.</div>}
                {broadcasts.map((b) => (
                  <div key={b.id} className="bc-item">
                    <div style={{ flex: 1 }}>
                      <b>{b.title}</b>
                      {b.body && <div>{b.body}</div>}
                      <small>
                        {b.lotId ? `Lot ${b.lotId}` : 'All drivers'} · {b.severity} ·{' '}
                        {new Date(b.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                      </small>
                    </div>
                    <button
                      className="btn small danger"
                      onClick={() => source?.deleteBroadcast(b.id)}
                      aria-label={`Remove alert ${b.title}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
      {editing && <EditLotModal lot={editing} onClose={() => setEditing(null)} />}
      <Toasts />
    </div>
  );
}
