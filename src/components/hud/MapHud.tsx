import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { STATUS_NAME } from '../../data/campus';
import { stallLabel } from '../../lib/layout';
import { DAY_END, DAY_START, fmtTime } from '../../lib/time';
import { useParkStore } from '../../store/useParkStore';
import type { Status } from '../../types';
import { StatusIcon, statusVar } from '../panel/Status';

const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
  </svg>
);
const PauseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M4 2.5h3v11H4zm5 0h3v11H9z" fill="currentColor" />
  </svg>
);

export function SimClockControl() {
  const clock = useParkStore((s) => s.clock);
  const setClock = useParkStore((s) => s.setClock);
  return (
    <div className="card clock">
      <button
        className="play"
        aria-label={clock.running ? 'Pause simulated time' : 'Play simulated time'}
        onClick={() => setClock({ running: !clock.running, speed: clock.speed || 2.4 })}
      >
        {clock.running ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div className="t">
        <small>Simulated time</small>
        {fmtTime(clock.minute)}
      </div>
      <input
        type="range"
        min={DAY_START}
        max={DAY_END}
        step={5}
        value={Math.round(clock.minute)}
        aria-label="Simulated time of day"
        onChange={(e) => setClock({ minute: +e.target.value })}
      />
    </div>
  );
}

export function MapHud() {
  const view = useParkStore((s) => s.view);
  const setView = useParkStore((s) => s.setView);
  const alertsOn = useParkStore((s) => s.alertsOn);
  const setAlertsOn = useParkStore((s) => s.setAlertsOn);
  const resetFocus = useParkStore((s) => s.resetFocus);
  return (
    <div className="hud">
      <div className="card viewseg" role="group" aria-label="Map view">
        <button aria-pressed={view === '3d'} onClick={() => setView('3d')}>
          3D
        </button>
        <button aria-pressed={view === '2d'} onClick={() => setView('2d')}>
          2D
        </button>
        <button aria-pressed={view === 'list'} onClick={() => setView('list')}>
          List
        </button>
      </div>
      <SimClockControl />
      <div className="hud-right">
        <button
          className="iconbtn"
          aria-pressed={alertsOn}
          aria-label="Parking alerts"
          title="Parking alerts"
          onClick={() => setAlertsOn(!alertsOn)}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </button>
        <button className="iconbtn" aria-label="Reset view" title="Reset view" onClick={resetFocus}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
        <Link className="iconbtn" to="/admin" aria-label="Staff console" title="Staff console">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="7" height="9" rx="1" />
            <rect x="14" y="3" width="7" height="5" rx="1" />
            <rect x="14" y="12" width="7" height="9" rx="1" />
            <rect x="3" y="16" width="7" height="5" rx="1" />
          </svg>
        </Link>
      </div>
    </div>
  );
}

export function Legend() {
  const items: Status[] = ['av', 'li', 'fu', 'cl'];
  return (
    <div className="card legend" aria-label="Map legend">
      {items.map((s) => (
        <span key={s} className="st">
          <span style={{ color: `var(--${statusVar(s)})`, display: 'inline-flex' }}>
            <StatusIcon st={s} />
          </span>
          {STATUS_NAME[s]}
        </span>
      ))}
      <span className="st">
        <span className="isa" style={{ width: 14, height: 14, fontSize: 9 }} aria-hidden="true">
          ♿
        </span>
        Accessible stall
      </span>
    </div>
  );
}

export function Toasts() {
  const toasts = useParkStore((s) => s.toasts);
  const dismiss = useParkStore((s) => s.dismissToast);
  const selectLot = useParkStore((s) => s.selectLot);
  const colour = { info: 'var(--accent)', ok: 'var(--ok)', warn: 'var(--warn)', bad: 'var(--bad)' };
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast" style={{ ['--c' as string]: colour[t.severity] }}>
          <div>
            <b>{t.title}</b>
            {t.body}
          </div>
          {t.lotId ? (
            <button
              onClick={() => {
                selectLot(t.lotId!);
                dismiss(t.id);
              }}
            >
              View
            </button>
          ) : (
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss">
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function PickBanner() {
  const picking = useParkStore((s) => s.picking);
  const lot = useParkStore((s) => (s.picking ? s.lotById[s.picking] : undefined));
  const cancel = useParkStore((s) => s.cancelPick);
  const saveCar = useParkStore((s) => s.saveCar);
  const suggest = useParkStore((s) => s.suggestStall);
  if (!picking || !lot) return null;
  const sug = suggest(picking);
  return (
    <div className="banner" role="status">
      <span>Tap the stall where you parked in {lot.name}</span>
      <button onClick={() => saveCar(picking, sug)}>Use {stallLabel(lot, lot.stalls[sug])}</button>
      <button onClick={cancel}>Cancel</button>
    </div>
  );
}

export function FindCarButton() {
  const findCar = useParkStore((s) => s.findCar);
  return (
    <button className="fab" onClick={findCar}>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        aria-hidden="true"
      >
        <path d="M5 17h14M6 17l1.5-5h9L18 17M7 17v2M17 17v2" />
        <path d="M12 3v4M9.5 5.5 12 8l2.5-2.5" />
      </svg>
      Find my car
    </button>
  );
}

/** Warns in live mode when no occupancy update has arrived recently (simulator not running). */
export function OfflineNotice() {
  const mode = useParkStore((s) => s.mode);
  const heartbeat = useParkStore((s) => s.heartbeat);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);
  if (mode !== 'live' || !heartbeat || now - heartbeat < 30000) return null;
  return (
    <div className="offline" role="status">
      Availability hasn't updated for {Math.round((now - heartbeat) / 60000) || 1} min. Start the simulator
      with <code>npm run simulate</code>.
    </div>
  );
}
