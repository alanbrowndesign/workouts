# Workouts

Touch-first, iPad-first PWA for logging strength training. Local-first
(IndexedDB), offline-capable, no account required, exportable to JSON.

## Stack

- Vite + React + TypeScript
- Tailwind v4 (`@theme` tokens)
- Zustand (rest timer state) — UI state otherwise lives in components
- Dexie via a repository layer in `src/db/repo.ts` — UI never touches Dexie directly
- TanStack Router
- vite-plugin-pwa (`generateSW`)
- Recharts (lazy-loaded so the main bundle stays small)
- date-fns
- dnd-kit for routine reordering
- Zod for import validation
- Vitest for unit tests; fake-indexeddb in setup

## Scripts

```bash
npm install
npm run dev       # local dev (PWA dev mode disabled — use `build && preview` to test PWA install)
npm run build     # type-check + production bundle, generates manifest + service worker
npm run preview   # serve the production bundle
npm test          # vitest
npm run typecheck # tsc -b --noEmit
```

## What's in v1 (Phase 1 MVP)

- Routines CRUD with reorderable exercise list (dnd-kit), per-row sets/rep-range/rest editor
- Exercises CRUD with searchable list
- Logger with single-tap set logging, pre-filled values from previous session
- Programmable rest timer (per-routine override, per-exercise default, global fallback) — auto-starts on log, slides up, supports `+30s`, collapse to pill, dismiss; survives a refresh via sessionStorage
- Calendar month view, tap a day to see workouts, tap a workout for read-only breakdown
- Exercise detail with PRs (best weight, best reps, est. 1RM via Epley), progress chart (1RM / max weight / volume), and full history
- Progress dashboard (workouts this week/month, weekly volume sparkline, recent PRs in 30 days)
- Settings: JSON export, JSON import (Zod-validated, atomic replace), units (kg/lb display only), default rest timer, theme, danger-zone reset
- PWA manifest + service worker with app-shell precache; iPad install meta tags

## Architecture notes

- All writes go through `src/db/repo.ts`. Tests swap in fresh in-memory DBs via `setDb(new WorkoutsDB(name))`.
- All IDs are UUIDs and every record has `createdAt` / `updatedAt` so future sync (Phase 2) does not require a migration.
- Derived data (PRs, last-session, weekly volume) is computed on read. Caching can be added if profiling shows a need.
- Workout snapshot semantics: routine exercises are copied into pending `WorkoutSet` rows at workout-start. Editing the routine afterwards does not affect the running workout.
- Heavy chart dependencies are lazy-loaded so the initial paint stays under ~160 kB gzipped.
