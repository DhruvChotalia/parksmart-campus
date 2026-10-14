import { useParkStore } from '../../store/useParkStore';
import type { UserPermit } from '../../types';

const OPTIONS: { id: UserPermit; label: string }[] = [
  { id: 'student', label: 'Student' },
  { id: 'staff', label: 'Faculty / Staff' },
  { id: 'visitor', label: 'Visitor' },
];

export function ProfilePicker() {
  const profile = useParkStore((s) => s.profile);
  const setProfile = useParkStore((s) => s.setProfile);
  return (
    <>
      <div className="eyebrow" id="permit-label">
        I'm parking as
      </div>
      <div className="seg" role="group" aria-labelledby="permit-label">
        {OPTIONS.map((o) => (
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
        <label htmlFor="acc-toggle">
          <span className="isa" aria-hidden="true">
            ♿
          </span>
          I need accessible parking
        </label>
        <input
          id="acc-toggle"
          type="checkbox"
          className="toggle"
          checked={profile.accessible}
          onChange={(e) => setProfile({ accessible: e.target.checked })}
        />
      </div>
    </>
  );
}
