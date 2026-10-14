import { useMemo } from 'react';
import { rankLots, type Ranked } from '../lib/ranking';
import { buildingById, useParkStore } from '../store/useParkStore';

/** Lots with live info and walking time for the current profile and destination. */
export function useRanked(): Ranked[] {
  const lots = useParkStore((s) => s.lots);
  const occ = useParkStore((s) => s.occ);
  const profile = useParkStore((s) => s.profile);
  const dest = useParkStore((s) => s.dest);
  return useMemo(
    () => rankLots(lots, occ, profile, dest ? buildingById[dest] : null),
    [lots, occ, profile, dest],
  );
}
