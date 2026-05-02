# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install               # one-time
npm run dev               # Vite dev server (PWA service worker disabled in dev)
npm run build             # tsc -b && vite build — emits manifest + service worker
npm run preview           # serve the production bundle (use this to test PWA install behavior)
npm test                  # vitest run — unit + jsdom integration
npm run test:watch        # vitest in watch mode
npm run test:e2e          # playwright (requires `npm run test:e2e:install` once)
npm run test:e2e:install  # downloads Chromium for Playwright
npm run typecheck         # tsc -b --noEmit
```

Run a single test file: `npx vitest run src/db/derived.test.ts`
Run a single test name: `npx vitest run -t "best weight"`

### Test layers

- **Unit (`src/**/*.test.ts`)** — pure functions and the repository against `fake-indexeddb`. Each test gets a fresh `WorkoutsDB` via `setDb()`.
- **Integration (`src/test/integration.test.tsx`)** — mounts the real `RouterProvider` in jsdom against a fresh DB, asserts no thrown errors and no `console.error`. Catches `useLiveQuery` / Dexie transaction bugs that pure-repo tests miss. Anything called inside a `useLiveQuery` querier must stay read-only — Dexie wraps the querier in a read-only transaction, and any write throws `Readwrite transaction in liveQuery context`.
- **E2E (`tests/e2e/*.spec.ts`)** — Playwright runs `npm run build && npm run preview` and drives the iPad device profile through the happy path. Use this to verify gestures and the actual PWA install surface.

## Architecture

### Repository pattern around Dexie

UI components must never import `dexie` or call `db.*` directly — every read and write goes through the typed functions in `src/db/repo.ts`. This is the only place where `updatedAt` is stamped, transactions are coordinated, and IDs are minted (UUIDs, not auto-increment, so future sync stays safe).

`src/db/db.ts` exposes `getDb()` / `setDb()`. Tests swap in fresh in-memory `WorkoutsDB` instances per `beforeEach` so they share no state — see `src/db/repo.test.ts` for the pattern. `fake-indexeddb` is loaded globally in `src/test/setup.ts`.

### Derived data is computed on read, not stored

There is no `PersonalRecord` table. PRs (best weight / best reps / est. 1RM via Epley), per-workout chart series, weekly volume, and PR detection are all functions in `src/db/derived.ts` that operate on raw `WorkoutSet` arrays. Caching can be added later if profiling shows a need — don't pre-emptively materialize these into tables.

### Workout snapshotting

`startWorkout({ routine })` snapshots the routine's exercises into pending `WorkoutSet` rows at workout-start, pre-filling weight/reps from the most recent completed session for the same exercise via `getLastSetsForExercise`. Editing the routine afterwards does not affect a running workout — this is intentional. Improvised mid-workout additions (`addExerciseToWorkout`) go onto the workout but are not written back to the routine.

### Rest timer

`src/stores/restTimer.ts` is a Zustand store persisted to **sessionStorage** so the timer survives a tab refresh. The Logger calls `start(seconds, exerciseId)` when a set is logged, picking the duration as: routine-exercise override → exercise default → `Settings.defaultRestSeconds`. `RestTimerOverlay` is mounted once at the root layout and renders nothing when `startedAt` is null.

### Routing

TanStack Router with a code-defined `routeTree` in `src/router.tsx`. Heavy chart screens (`ExerciseDetail`, `Progress`) are wrapped in `React.lazy` + `Suspense` so Recharts is excluded from the initial bundle — keep them lazy if you add more chart-heavy screens. The bottom `TabBar` hides itself on the Logger route.

### Units

All weights are stored in **kilograms** internally. `Settings.units` is display-only — `src/lib/format.ts` provides `toDisplayWeight` / `fromDisplayWeight` / `formatWeight`. Steppers in the Logger convert at the edge.

### Bundle splitting

`vite.config.ts` defines `manualChunks` to keep React, the router, Dexie, dnd-kit, and Recharts in separate chunks. Don't import `recharts` from any screen rendered before user interaction — it would defeat the lazy split.

### Import / export contract

Export shape lives in `exportAll()` (`src/db/repo.ts`); the matching Zod schema is in `src/db/schema.ts`. Bumping the data model requires updating both, plus a `version` bump on `exportPayloadSchema`. Import is atomic: clear-then-bulk-add inside one transaction.

## Data model invariants

- Every record (Exercise, Routine, Workout, WorkoutSet) has a UUID `id` and ISO `createdAt` / `updatedAt`. Don't introduce auto-increment IDs.
- A `Workout` is "active" iff `completedAt` is undefined. `getActiveWorkout()` relies on this.
- `WorkoutSet.exerciseOrder` is the position of the exercise within the workout (0-based, matches the routine's `RoutineExercise.order` at start). `setNumber` is 1-based within an exercise. Together with `workoutId` they form the natural sort key for the Logger.
- `isCompleted=true` requires a `completedAt` ISO timestamp; `unlogSet` clears both.

## Touch UX expectations

The brief's interaction model assumes fingers, not pointers:
- Hit targets are `tap-target` (44pt) or `tap-target-lg` (56pt). Don't build smaller controls.
- Steppers repeat-fire on long-press (`useRepeatPress`). Don't replace them with `<input type="number">` on the Logger.
- The Logger's `SetRow` supports swipe-right to log / swipe-left to unlog. Gesture state lives in refs, not React state, to keep renders cheap.
- Long-press gestures use `useLongPress` with a 400 ms threshold and a small move tolerance so a press that becomes a scroll cancels.
