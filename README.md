# ParkSmart Campus

**BTH745 · Group 3** — Harleen Kaur, Dhruv Chotalia, Huzaifa Ibrar, Rudra Patel, Vidhi Parmar

A smart campus parking assistant. Drivers say where they're going, and ParkSmart ranks parking lots by
walking time, live availability and permit eligibility, then shows the walking route in a **3D** or **2D**
campus map. Parking staff get a console to close lots, push alerts and control the simulation used for
usability testing.

> Parking sensors are out of scope for the course (confirmed with our professor), so availability comes
> from a **simulator** that follows realistic weekday patterns. The app can't tell the difference: swap the
> simulator for real sensors later and nothing in the UI changes.

---

## Quick start (2 minutes, no accounts needed)

Requirements: [Node.js 20 LTS](https://nodejs.org), [Git](https://git-scm.com), [VS Code](https://code.visualstudio.com).

```bash
git clone <your-repo-url> parksmart
cd parksmart
npm install
npm run dev
```

Open http://localhost:5173. With no Supabase keys the app runs in **demo mode**: the whole backend runs
inside the browser, so it works offline and in class. Press **▶ Demo scenario** to play the Harleen
use case from our proposal.

When VS Code opens the folder, accept **"Install recommended extensions"** (Prettier, Live Share,
Vitest, GitLens, SQLTools).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app with hot reload |
| `npm test` | Run the engine tests (layout, routing, ranking, simulator) |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build into `dist/` |
| `npm run seed` | Load the campus into Supabase (live mode) |
| `npm run simulate` | Run the availability simulator against Supabase (live mode) |

---

## Live mode with Supabase (real backend)

1. Create a free project at [supabase.com](https://supabase.com).
2. **SQL Editor →** paste and run `supabase/migrations/001_schema.sql`.
3. **Authentication → Sign In / Providers →** enable **Anonymous sign-ins** (gives each device a user id
   for saved cars, with no sign-up screen).
4. Copy `.env.example` to `.env.local` and fill in the four values from **Project Settings → API**.
5. Load the campus and start the simulator (leave it running in a VS Code terminal):
   ```bash
   npm run seed
   npm run simulate
   ```
6. `npm run dev` — the header now says **Live data**. Open the app on two devices: they update together.
7. **Make yourself staff:** open the staff console (grid icon, top right). It shows your user id. In the
   SQL editor run `insert into staff (user_id) values ('<that id>');` and reload.

The service-role key is only used by the Node scripts on your machine. Never put it in a `VITE_`
variable or commit `.env.local` (it's already in `.gitignore`).

## Deploy (free) on Vercel

1. Push the repo to GitHub.
2. [vercel.com](https://vercel.com) → **Add New Project** → import the repo. Vercel detects Vite.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Environment Variables** (leave them out
   to deploy the demo-mode version).
4. Every push to `main` redeploys. Share the link with testers and the professor.

The simulator still runs from one teammate's laptop (`npm run simulate`) during tests and demos.

## Deploy (free) on Render

The repo includes a `render.yaml` blueprint for a free static site.

1. [render.com](https://render.com) → sign in with GitHub → **New** → **Blueprint** → pick this repo.
   Render reads `render.yaml`: build `npm ci && npm run build`, publish `./dist`, branch `main`.
2. When asked for `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, leave them empty for demo mode,
   or paste the Supabase values for live mode. They're baked in at build time, so changing them
   later needs a redeploy (**Manual Deploy → Clear build cache & deploy**).
3. Every push to `main` redeploys. The site is at `https://parksmart-campus.onrender.com` (or similar).

No rewrite rules are needed because the app uses hash routes (`/#/admin`). Static sites on Render's
free plan don't sleep, so the link stays fast for testers.

In demo mode each browser tab runs its own simulator, so the staff console only controls the tab it's
open in. For usability tests, open `/#/admin` in the participant's own tab (same phone), or use live
mode so the facilitator's laptop controls every device.

---

## Features

**Driver app**
- Destination-first search with aliases ("gym", "bldg a", "a2104") and keyboard navigation
- Recommendation card plus ranked alternatives (sort by best match, closest, most spaces; EV and
  hide-full filters)
- Permit profile (Student / Faculty-Staff / Visitor) and accessible-parking mode; ineligible lots are
  flagged before the driver picks them (error prevention)
- Lot details: live free spaces, capacity bar, permits, rate, hours, accessible and EV stalls, walking
  time, "usually full by…" forecast, occupancy trend chart, staff alerts for that lot
- Walking routes computed with A* path-finding around buildings
- **3D map** (three.js): instanced cars appear and leave in real time, status-coloured lot borders, pins,
  night mode with lit windows
- **2D map** (SVG): every stall drawn, pan and zoom, keyboard-reachable pins, works without WebGL
- Save my spot (tap the stall or take the suggested one) and Find my car with a route back
- Optional status-change alerts ("Lot P4 is now full, try Lot P3")
- Status always shown by **shape and colour**; screen-reader labels; reduced-motion support; light and dark themes

**Staff console** (`/#/admin`)
- Campus KPIs: free spaces, occupancy, full and closed lots
- Close or reopen a lot with a note for drivers; edit permits, rate, hours and simulated demand
- Override a lot's occupancy (empty / half / almost full / full) to stage test scenarios
- Simulation clock: play, pause, speed and preset scenarios (8:45 rush, 10:30 peak…)
- Send alerts to all drivers or one lot

---

## Project structure

```
src/
  data/
    campus.ts           Buildings, lots, roads (also the database seed)
    source.ts           ParkingSource interface: the only way the UI gets data
    localSource.ts      Demo mode: in-browser simulator
    supabaseSource.ts   Live mode: Postgres + Realtime
  lib/                  Pure logic, shared with the Node scripts and covered by tests
    layout.ts           Generates stall layouts for each lot
    occupancy.ts        Weekday demand model and simulation step
    pathfinding.ts      A* walking routes
    ranking.ts          Permit rules, lot status, ranking and forecasts
  store/useParkStore.ts App state (Zustand): profile, destination, selection, car, alerts
  components/
    panel/              Search, results list, recommendation, lot detail
    map3d/              React Three Fiber scene
    map2d/              SVG map
    hud/                Map controls, clock, legend, toasts
  pages/                ParkingApp (driver) and AdminPage (staff)
scripts/                seed.ts and simulate.ts (Node, service role)
supabase/migrations/    Schema, row-level security, realtime
tests/                  Vitest
docs/                   Architecture, usability-testing kit, team plan
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/USABILITY_TESTING.md](docs/USABILITY_TESTING.md)
and [docs/TEAM_PLAN.md](docs/TEAM_PLAN.md).

## Changing the campus

Edit `src/data/campus.ts`. Each building and lot is a rectangle in scene units (1 unit ≈ 2.4 m; x = east,
z = south). Stall layouts, walking routes, both maps and the database seed all derive from this file.
Re-run `npm run seed` in live mode.
