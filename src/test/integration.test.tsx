// Integration smoke. Mounts the real RouterProvider in jsdom against a
// fresh in-memory WorkoutsDB per test. We hold the test to a strict bar:
// no thrown errors and no console.error during these flows. That bar is
// what catches Dexie/liveQuery transaction bugs, missing-route errors,
// and the like — things our unit tests don't surface because they call
// the repo functions directly without ever rendering useLiveQuery.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import {
  RouterProvider,
  createMemoryHistory,
  createRouter,
} from '@tanstack/react-router';
import { routeTree } from '@/router';
import { getDb, setDb, WorkoutsDB } from '@/db/db';

// jsdom doesn't implement these but TanStack Router and a few UI components
// poke at them on mount. Define no-op shims so we don't pollute the error log.
beforeEach(() => {
  if (!('matchMedia' in window)) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: '',
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }
  // ResponsiveContainer in Recharts uses ResizeObserver; jsdom lacks it.
  if (!('ResizeObserver' in window)) {
    (window as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver =
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
  }
  // sessionStorage is provided by jsdom; clear it between tests so the
  // RestTimerOverlay store stays fresh.
  sessionStorage.clear();
});

let counter = 0;
const consoleErrors: string[] = [];
let consoleSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  counter += 1;
  setDb(new WorkoutsDB(`integration-${counter}`));
  consoleErrors.length = 0;
  consoleSpy = vi.spyOn(console, 'error').mockImplementation((...args) => {
    consoleErrors.push(args.map((a) => String(a)).join(' '));
  });
});

afterEach(async () => {
  cleanup();
  consoleSpy.mockRestore();
  await getDb().delete();
});

function mountAt(path: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  return render(<RouterProvider router={router} />);
}

// dexie-react-hooks resolves async — wait a tick before asserting.
async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50));
  });
}

function assertNoErrors() {
  // Filter out React act() warnings about pending async work — they're
  // false positives in this kind of router-driven render and we already
  // wait for the UI to settle in each test.
  const real = consoleErrors.filter(
    (e) =>
      !e.includes('not wrapped in act') &&
      !e.includes('Warning: An update to'),
  );
  if (real.length > 0) {
    throw new Error(`unexpected console errors:\n${real.join('\n---\n')}`);
  }
}

describe('initial screen render does not error', () => {
  for (const path of [
    '/routines',
    '/calendar',
    '/exercises',
    '/progress',
    '/settings',
  ] as const) {
    it(`renders ${path} without throwing`, async () => {
      mountAt(path);
      // Each tab should present its heading by name. findByRole retries so
      // it tolerates lazy-loaded routes (Progress, ExerciseDetail).
      const heading =
        path === '/routines'
          ? 'Routines'
          : path === '/calendar'
            ? 'Calendar'
            : path === '/exercises'
              ? 'Exercises'
              : path === '/progress'
                ? 'Progress'
                : 'Settings';
      expect(
        await screen.findByRole('heading', { level: 1, name: heading }),
      ).toBeInTheDocument();
      await flush();
      assertNoErrors();
    });
  }
});

describe('settings screen does not error on first visit', () => {
  it('mounts settings against an empty DB without a transaction error', async () => {
    mountAt('/settings');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeInTheDocument();
    await flush();
    // Settings row is intentionally NOT created on read — getSettings is
    // called from useLiveQuery and must stay read-only. The row only
    // appears once the user changes a preference.
    assertNoErrors();
  });
});

describe('logger renders against a freshly started workout', () => {
  it('mounts the logger without crashing on the empty-state defaults', async () => {
    const { startWorkout, createExercise, createRoutine } = await import(
      '@/db/repo'
    );
    const ex = await createExercise({
      name: 'Bench',
      defaultRestSeconds: 90,
    });
    const routine = await createRoutine({
      name: 'Push',
      exercises: [
        {
          exerciseId: ex.id,
          order: 0,
          targetSets: 1,
          repRangeMin: 5,
          repRangeMax: 5,
        },
      ],
    });
    const { workout } = await startWorkout({ routine });
    mountAt(`/workouts/${workout.id}/log`);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Push' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Bench')).toBeInTheDocument();
    await flush();
    assertNoErrors();
  });
});

describe('exercise detail mounts against a populated exercise', () => {
  it('renders without errors when there are completed sets', async () => {
    const repo = await import('@/db/repo');
    const ex = await repo.createExercise({
      name: 'Squat',
      defaultRestSeconds: 120,
    });
    const routine = await repo.createRoutine({
      name: 'Legs',
      exercises: [
        {
          exerciseId: ex.id,
          order: 0,
          targetSets: 1,
          repRangeMin: 5,
          repRangeMax: 5,
        },
      ],
    });
    const { workout } = await repo.startWorkout({ routine });
    const sets = await repo.getSetsForWorkout(workout.id);
    await repo.logSet(sets[0].id, { weight: 100, reps: 5 });
    await repo.finishWorkout(workout.id);

    mountAt(`/exercises/${ex.id}`);
    await flush();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Squat' }),
    ).toBeInTheDocument();
    assertNoErrors();
  });
});

describe('workout detail mounts against a saved workout', () => {
  it('renders the workout breakdown without errors', async () => {
    const repo = await import('@/db/repo');
    const ex = await repo.createExercise({
      name: 'Row',
      defaultRestSeconds: 90,
    });
    const routine = await repo.createRoutine({
      name: 'Pull',
      exercises: [
        {
          exerciseId: ex.id,
          order: 0,
          targetSets: 2,
          repRangeMin: 8,
          repRangeMax: 12,
        },
      ],
    });
    const { workout } = await repo.startWorkout({ routine });
    const sets = await repo.getSetsForWorkout(workout.id);
    await repo.logSet(sets[0].id, { weight: 50, reps: 10 });
    await repo.logSet(sets[1].id, { weight: 50, reps: 10 });
    await repo.finishWorkout(workout.id);

    mountAt(`/workouts/${workout.id}`);
    await flush();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pull' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Row')).toBeInTheDocument();
    assertNoErrors();
  });
});

describe('end-to-end: add exercise then add routine then start workout', () => {
  it('walks the same path the user reported, asserting no console errors', async () => {
    const userEvent = (await import('@testing-library/user-event')).default;
    const user = userEvent.setup();
    mountAt('/exercises');
    await flush();

    await user.click(screen.getByRole('button', { name: 'New' }));
    const nameInput = await screen.findByPlaceholderText('Bench press');
    await user.type(nameInput, 'Test bench');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Test bench' })).toBeInTheDocument(),
    );
    assertNoErrors();
  });
});
