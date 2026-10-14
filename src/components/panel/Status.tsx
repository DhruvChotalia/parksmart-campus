import { STATUS_NAME } from '../../data/campus';
import type { Status } from '../../types';

/** Status is always encoded by shape as well as colour (WCAG 1.4.1 — use of colour). */
export function StatusIcon({ st, size = 14 }: { st: Status; size?: number }) {
  const c = 'currentColor';
  if (st === 'av')
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill={c} />
        <path
          d="M4.6 8.2 7 10.5l4.4-4.6"
          fill="none"
          stroke="var(--panel)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  if (st === 'li')
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.2" fill="none" stroke={c} strokeWidth="1.8" />
        <path d="M8 1.8a6.2 6.2 0 0 1 0 12.4z" fill={c} />
      </svg>
    );
  if (st === 'fu')
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill={c} />
        <path
          d="m5.3 5.3 5.4 5.4m0-5.4-5.4 5.4"
          stroke="var(--panel)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1" y="4" width="14" height="8" rx="1.5" fill={c} />
      <path d="M4 12 8 4m1 8 4-8" stroke="var(--panel)" strokeWidth="1.6" />
    </svg>
  );
}

export function StatusBadge({ st }: { st: Status }) {
  return (
    <span className={`st st-${st}`}>
      <StatusIcon st={st} />
      {STATUS_NAME[st]}
    </span>
  );
}

export const statusVar = (st: Status) =>
  st === 'av' ? 'ok' : st === 'li' ? 'warn' : st === 'fu' ? 'bad' : 'closed';
