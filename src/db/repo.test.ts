import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb, setDb, WorkoutsDB } from './db';
import {
  addExerciseToWorkout,
  addSet,
  createExercise,
  createRoutine,
  exportAll,
  finishWorkout,
  getActiveWorkout,
  getLastSetsForExercise,
  getSetsForWorkout,
  importAll,
  logSet,
  startWorkout,
  unlogSet,
} from './repo';

let counter = 0;

beforeEach(() => {
  counter += 1;
  setDb(new WorkoutsDB(`test-${counter}`));
});

afterEach(async () => {
  await getDb().delete();
});

describe('exercises and routines', () => {
  it('creates an exercise with timestamps and a UUID', async () => {
    const ex = await createExercise({ name: 'Bench', defaultRestSeconds: 90 });
    expect(ex.id).toMatch(/-/);
    expect(ex.createdAt).toEqual(ex.updatedAt);
  });

  it('starts a workout from a routine and pre-fills planned sets', async () => {
    const ex = await createExercise({ name: 'Squat', defaultRestSeconds: 120 });
    const routine = await createRoutine({
      name: 'Legs',
      exercises: [
        {
          exerciseId: ex.id,
          order: 0,
          targetSets: 3,
          repRangeMin: 5,
          repRangeMax: 5,
        },
      ],
    });

    const { workout } = await startWorkout({ routine });
    expect(workout.routineId).toBe(routine.id);

    const sets = await getSetsForWorkout(workout.id);
    expect(sets).toHaveLength(3);
    expect(sets.map((s) => s.setNumber)).toEqual([1, 2, 3]);
    expect(sets.every((s) => s.isCompleted === false)).toBe(true);
    expect(sets[0].reps).toBe(5);
    // No prior history means pre-filled weight is 0.
    expect(sets[0].weight).toBe(0);
  });
});

describe('logging and pre-fill', () => {
  it('pre-fills next workout from previous workout for same exercise', async () => {
    const ex = await createExercise({ name: 'Press', defaultRestSeconds: 90 });
    const routine = await createRoutine({
      name: 'Push',
      exercises: [
        {
          exerciseId: ex.id,
          order: 0,
          targetSets: 2,
          repRangeMin: 5,
          repRangeMax: 5,
        },
      ],
    });

    const { workout: w1 } = await startWorkout({ routine });
    const w1Sets = await getSetsForWorkout(w1.id);
    await logSet(w1Sets[0].id, { weight: 60, reps: 5 });
    await logSet(w1Sets[1].id, { weight: 60, reps: 5 });
    await finishWorkout(w1.id);

    const { workout: w2 } = await startWorkout({ routine });
    const w2Sets = await getSetsForWorkout(w2.id);
    expect(w2Sets[0].weight).toBe(60);
    expect(w2Sets[0].reps).toBe(5);
  });

  it('logSet marks completed and records timestamp; unlog reverses', async () => {
    const ex = await createExercise({ name: 'Pull', defaultRestSeconds: 90 });
    const { workout } = await startWorkout({ name: 'Improvised' });
    const set = await addSet({
      workoutId: workout.id,
      exerciseId: ex.id,
      exerciseOrder: 0,
      setNumber: 1,
      weight: 0,
      reps: 0,
      isCompleted: false,
    });
    await logSet(set.id, { weight: 50, reps: 8 });
    let after = await getSetsForWorkout(workout.id);
    expect(after[0].isCompleted).toBe(true);
    expect(after[0].weight).toBe(50);
    expect(after[0].completedAt).toBeTruthy();
    await unlogSet(set.id);
    after = await getSetsForWorkout(workout.id);
    expect(after[0].isCompleted).toBe(false);
    expect(after[0].completedAt).toBeUndefined();
  });

  it('addExerciseToWorkout uses the next exerciseOrder slot', async () => {
    const a = await createExercise({ name: 'A', defaultRestSeconds: 60 });
    const b = await createExercise({ name: 'B', defaultRestSeconds: 60 });
    const routine = await createRoutine({
      name: 'R',
      exercises: [
        {
          exerciseId: a.id,
          order: 0,
          targetSets: 1,
          repRangeMin: 5,
          repRangeMax: 5,
        },
      ],
    });
    const { workout } = await startWorkout({ routine });
    await addExerciseToWorkout({ workoutId: workout.id, exerciseId: b.id });
    const sets = await getSetsForWorkout(workout.id);
    const orders = new Set(sets.map((s) => s.exerciseOrder));
    expect(orders).toEqual(new Set([0, 1]));
  });
});

describe('active workout', () => {
  it('returns the open workout, not completed ones', async () => {
    const { workout: open } = await startWorkout({ name: 'open' });
    expect((await getActiveWorkout())?.id).toBe(open.id);
    await finishWorkout(open.id);
    expect(await getActiveWorkout()).toBeUndefined();
  });
});

describe('getLastSetsForExercise', () => {
  it('returns the most recent workout’s sets only', async () => {
    const ex = await createExercise({ name: 'X', defaultRestSeconds: 60 });
    const routine = await createRoutine({
      name: 'R',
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
    const { workout: w1 } = await startWorkout({ routine });
    const w1Sets = await getSetsForWorkout(w1.id);
    await logSet(w1Sets[0].id, { weight: 50, reps: 5 });
    await finishWorkout(w1.id);

    const { workout: w2 } = await startWorkout({ routine });
    const w2Sets = await getSetsForWorkout(w2.id);
    await logSet(w2Sets[0].id, { weight: 60, reps: 5 });
    await finishWorkout(w2.id);

    const last = await getLastSetsForExercise(ex.id);
    expect(last).toHaveLength(1);
    expect(last[0].weight).toBe(60);
  });
});

describe('export and import round-trip', () => {
  it('exports and re-imports without loss', async () => {
    const ex = await createExercise({ name: 'Roundtrip', defaultRestSeconds: 90 });
    await createRoutine({
      name: 'r',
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
    const payload = await exportAll();

    setDb(new WorkoutsDB(`fresh-${counter++}`));
    await importAll(payload);
    const re = await exportAll();
    expect(re.exercises).toHaveLength(payload.exercises.length);
    expect(re.routines).toHaveLength(payload.routines.length);
  });
});
