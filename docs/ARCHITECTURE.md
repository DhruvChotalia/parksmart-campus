# Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React + Vite)"]
    UI["Panel · 3D map · 2D map · Staff console"]
    Store["Zustand store\n(profile, destination, route, car, alerts)"]
    Engine["Shared engine (src/lib)\nlayout · occupancy · A* routes · ranking"]
    Src{{"ParkingSource"}}
    Local["LocalSource\n(demo mode)"]
    UI <--> Store
    Store --> Engine
    Store <--> Src
    Src --- Local
  end
  subgraph Supabase["Supabase (live mode)"]
    PG[("Postgres\nlots · lots_live · sim_state\nbroadcasts · user_state · staff\noccupancy_log")]
    RT["Realtime"]
    Auth["Anonymous auth"]
    PG --> RT
  end
  Sim["scripts/simulate.ts\n(Node, service role)"]
  Src -- "SupabaseSource\nselect / update / rpc" --> PG
  RT -- "postgres_changes" --> Src
  Src --> Auth
  Sim -- "reads clock + saved cars\nwrites lots_live, occupancy_log" --> PG
  Sim --> Engine
```

## Key decisions

| Decision | Why |
| --- | --- |
| **One `ParkingSource` interface, two implementations** | The app runs identically offline (demo) and online (Supabase). Usability tests never depend on Wi-Fi, and the team can build UI before the backend is ready. |
| **Shared engine in `src/lib`** | The browser demo and the Node simulator use the same stall layout, demand curve and step function, so demo and live behave the same. It's pure TypeScript with unit tests. |
| **Occupancy stored as one string per lot** (`'0110…'`) | Seven small rows instead of ~650 stall rows keeps Realtime traffic tiny and atomic per lot. Stall order is deterministic from the lot rectangle. |
| **Simulated clock in the database** (`sim_state`) | Facilitators can set "8:45 AM rush" for every participant's device at once. |
| **Row Level Security** | Anyone can read; only rows in `staff` can change lots, occupancy, clock and alerts. Drivers change only their own `user_state`, and mark their stall through the `occupy_stall` RPC. |
| **HashRouter** | Works on any static host with no rewrite rules. |
| **3D chunk is lazy-loaded** | The 2D map and staff console load without downloading three.js. If WebGL fails, an error boundary falls back to 2D. |

## Ranking

```
score = walking minutes + (4 if status is Limited) − min(free spaces, 40) / 20
```

Lots that are closed, full or need a different permit are never recommended. They're listed in separate
groups so the driver understands why. Walking minutes use A* on a 3-unit grid with buildings as
obstacles, smoothed by line-of-sight, at 80 m/min.

## Status thresholds

| Status | Regular driver | Accessible-parking driver |
| --- | --- | --- |
| Available | more than max(5, 10% of capacity) free | 3+ accessible stalls free |
| Limited | 1 to that threshold | 1–2 free |
| Full | 0 free | 0 free |
| Closed | staff closed the lot | staff closed the lot |

These numbers are design choices to validate in usability testing (see USABILITY_TESTING.md).

## Replacing the simulator with real data

Anything that writes `lots_live.occ` (one character per stall) drives the app: a sensor gateway, a gate
counter, or a camera system. Gate counters only know totals, not stalls. For those, write a string with
the right number of `1`s and the UI works unchanged.
