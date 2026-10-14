# Team plan (Weeks 6–12)

## Ownership

| Area | Owner | Main files |
| --- | --- | --- |
| 3D map | Dhruv | `src/components/map3d/*` |
| 2D map + list views | _assign_ | `src/components/map2d/*`, `src/components/panel/LotResults.tsx` |
| Backend: Supabase, auth, staff console | _assign_ | `supabase/`, `src/data/supabaseSource.ts`, `src/pages/AdminPage.tsx` |
| Simulator + alerts logic | _assign_ | `scripts/simulate.ts`, `src/lib/occupancy.ts`, `src/store/useParkStore.ts` |
| Figma, usability testing, report | _assign_ | `docs/`, Figma file |

Everyone reviews at least one pull request per week.

## Schedule

| Week | Goal | Done when |
| --- | --- | --- |
| 6 | Everyone runs the app locally; Supabase project created; schema + seed run | `npm run dev` works on all laptops; header says **Live data** |
| 7 | Replace the fictional campus with traced Seneca footprints (optional); match the Figma components; set up the Vercel deploy | Shared link works on phones |
| 8 | **Usability testing** with the kit in `docs/USABILITY_TESTING.md` | 8–10 sessions recorded |
| 9 | Analyse results, choose the winning map approach | Findings table + decision in sprint report |
| 10–11 | Build out the winner: fixes from testing, accessibility pass, polish | All P1 issues closed |
| 12 | Final demo, report, presentation | Tagged release `v1.0` |

## Git workflow

```bash
git checkout -b feature/2d-zoom      # one branch per task
# ...work...
npm run typecheck && npm test        # must pass before pushing
git push -u origin feature/2d-zoom   # open a pull request on GitHub
```

CI (`.github/workflows/ci.yml`) runs typecheck, tests and build on every pull request. Merge only when
it's green and one teammate has approved.

Use **VS Code Live Share** for pair sessions on remote days, as a fix for the coordination issue noted in
Sprint Report 3.
