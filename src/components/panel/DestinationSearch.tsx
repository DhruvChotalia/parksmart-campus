import { useEffect, useId, useMemo, useState } from 'react';
import { BUILDINGS } from '../../data/campus';
import { buildingById, useParkStore } from '../../store/useParkStore';
import type { Building } from '../../types';

const QUICK = ['lib', 'aca', 'eng', 'stu', 'wel'];

function search(q: string): { b: Building; hint: string }[] {
  const t = q.trim().toLowerCase();
  if (!t) return BUILDINGS.map((b) => ({ b, hint: b.code }));
  return BUILDINGS.flatMap((b) => {
    const hay = [b.name.toLowerCase(), b.code.toLowerCase(), ...b.aliases];
    const hit = hay.find((s) => s.includes(t));
    return hit ? [{ b, hint: hit === b.name.toLowerCase() ? b.code : hit }] : [];
  });
}

export function DestinationSearch() {
  const dest = useParkStore((s) => s.dest);
  const setDest = useParkStore((s) => s.setDest);
  const [text, setText] = useState(dest ? buildingById[dest].name : '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const items = useMemo(() => search(text), [text]);

  useEffect(() => {
    setText(dest ? buildingById[dest].name : '');
  }, [dest]);

  const choose = (id: string | null) => {
    setDest(id);
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  return (
    <>
      <div className="eyebrow">
        <label htmlFor="dest-input">Where are you going?</label>
      </div>
      <div className="search">
        <div className="search-box">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="dest-input"
            type="text"
            autoComplete="off"
            placeholder="Building, room or place — e.g. Library"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && items[active] ? `${listId}-${active}` : undefined}
            value={text}
            onFocus={() => {
              setOpen(true);
              setActive(0);
            }}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (!items.length) return;
                setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (items[active]) choose(items[active].b.id);
              } else if (e.key === 'Escape') setOpen(false);
            }}
          />
          {text && (
            <button className="clear" aria-label="Clear destination" onClick={() => choose(null)}>
              ×
            </button>
          )}
        </div>
        {open && (
          <ul className="suggest" id={listId} role="listbox">
            {items.length === 0 && (
              <li aria-disabled="true">
                <span>No building matches. Try “Library” or “Bldg A”.</span>
              </li>
            )}
            {items.map((m, i) => (
              <li
                key={m.b.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(m.b.id);
                }}
              >
                <span>{m.b.name}</span>
                <small>{m.hint}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="chips" aria-label="Popular destinations">
        {QUICK.map((id) => (
          <button
            key={id}
            className="chip"
            aria-pressed={dest === id}
            onClick={() => setDest(dest === id ? null : id)}
          >
            {buildingById[id].name}
          </button>
        ))}
      </div>
    </>
  );
}
