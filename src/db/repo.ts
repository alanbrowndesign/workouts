// Repository layer. UI components must go through these functions instead
// of touching Dexie directly — that gives us one place to enforce the
// updatedAt timestamp, keep the data model consistent, and swap the
// storage engine if we ever want to.

import { v4 as uuid } from 'uuid';
import { getDb } from './db';
import type {
  Exercise,
  Routine,
  RoutineExercise,
  Settings,
  Workout,
  WorkoutSet,
} from './types';

const now = () => new Date().toISOString();

// ---------- Exercises ----------

export async function listExercises(): Promise<Exercise[]> {
  const all = await getDb().exercises.toArray();
  return all.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return getDb().exercises.get(id);
}

export async function createExercise(
  input: Omit<Exercise, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Exercise> {
  const ts = now();
  const exercise: Exercise = {
    id: uuid(),
    createdAt: ts,
    updatedAt: ts,
    ...input,
  };
  await getDb().exercises.add(exercise);
  return exercise;
}

export async function updateExercise(
  id: string,
  patch: Partial<Omit<Exercise, 'id' | 'createdAt'>>,
): Promise<void> {
  await getDb().exercises.update(id, { ...patch, updatedAt: now() });
}

export async function deleteExercise(id: string): Promise<void> {
  await getDb().exercises.delete(id);
}

// ---------- Routines ----------

export async function listRoutines(): Promise<Routine[]> {
  const all = await getDb().routines.toArray();
  return all.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getRoutine(id: string): Promise<Routine | undefined> {
  return getDb().routines.get(id);
}

export async function createRoutine(
  input: Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Routine> {
  const ts = now();
  const routine: Routine = {
    id: uuid(),
    createdAt: ts,
    updatedAt: ts,
    ...input,
  };
  await getDb().routines.add(routine);
  return routine;
}

export async function updateRoutine(
  id: string,
  patch: Partial<Omit<Routine, 'id' | 'createdAt'>>,
): Promise<void> {
  await getDb().routines.update(id, { ...patch, updatedAt: now() });
}

export async function deleteRoutine(id: string): Promise<void> {
  await getDb().routines.delete(id);
}

// ---------- Workouts ----------

export async function listWorkouts(): Promise<Workout[]> {
  const all = await getDb().workouts.toArray();
  return all.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function getWorkout(id: string): Promise<Workout | undefined> {
  return getDb().workouts.get(id);
}

export async function getActiveWorkout(): Promise<Workout | undefined> {
  const open = await getDb()
    .workouts.filter((w) => !w.completedAt)
    .toArray();
  return open[0];
}

export async function startWorkout(opts: {
  routine?: Routine;
  name?: string;
}): Promise<{ workout: Workout; sets: WorkoutSet[] }> {
  const ts = now();
  const workout: Workout = {
    id: uuid(),
    routineId: opts.routine?.id,
    name: opts.name ?? opts.routine?.name ?? 'Workout',
    startedAt: ts,
  };

  // Snapshot routine exercises into pending WorkoutSet rows. We snapshot at
  // workout-start so editing the routine mid-session does not affect the
  // running workout.
  const sets: WorkoutSet[] = [];
  if (opts.routine) {
    const ordered = [...opts.routine.exercises].sort(
      (a, b) => a.order - b.order,
    );
    for (const re of ordered) {
      // Pre-fill from last session for this exercise.
      const last = await getLastSetsForExercise(re.exerciseId);
      for (let i = 0; i < re.targetSets; i++) {
        const lastForSet = last[i];
        sets.push({
          id: uuid(),
          workoutId: workout.id,
          exerciseId: re.exerciseId,
          exerciseOrder: re.order,
          setNumber: i + 1,
          weight: lastForSet?.weight ?? 0,
          reps: lastForSet?.reps ?? re.repRangeMin,
          isCompleted: false,
        });
      }
    }
  }

  await getDb().transaction(
    'rw',
    getDb().workouts,
    getDb().workoutSets,
    async () => {
      await getDb().workouts.add(workout);
      if (sets.length) await getDb().workoutSets.bulkAdd(sets);
    },
  );

  return { workout, sets };
}

export async function finishWorkout(workoutId: string): Promise<void> {
  await getDb().workouts.update(workoutId, { completedAt: now() });
}

export async function updateWorkout(
  id: string,
  patch: Partial<Omit<Workout, 'id' | 'startedAt'>>,
): Promise<void> {
  await getDb().workouts.update(id, patch);
}

export async function deleteWorkout(id: string): Promise<void> {
  await getDb().transaction(
    'rw',
    getDb().workouts,
    getDb().workoutSets,
    async () => {
      await getDb().workouts.delete(id);
      const sets = await getDb()
        .workoutSets.where('workoutId')
        .equals(id)
        .toArray();
      await getDb().workoutSets.bulkDelete(sets.map((s) => s.id));
    },
  );
}

// ---------- WorkoutSets ----------

export async function getSetsForWorkout(
  workoutId: string,
): Promise<WorkoutSet[]> {
  const sets = await getDb()
    .workoutSets.where('workoutId')
    .equals(workoutId)
    .toArray();
  return sets.sort((a, b) => {
    if (a.exerciseOrder !== b.exerciseOrder) {
      return a.exerciseOrder - b.exerciseOrder;
    }
    return a.setNumber - b.setNumber;
  });
}

export async function getSetsForExercise(
  exerciseId: string,
): Promise<WorkoutSet[]> {
  const sets = await getDb()
    .workoutSets.where('exerciseId')
    .equals(exerciseId)
    .toArray();
  return sets
    .filter((s) => s.isCompleted)
    .sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''));
}

// Returns the sets from the most recent *completed* workout that included
// this exercise, ordered by set number.
export async function getLastSetsForExercise(
  exerciseId: string,
): Promise<WorkoutSet[]> {
  const completed = await getSetsForExercise(exerciseId);
  if (completed.length === 0) return [];
  const lastWorkoutId = completed[completed.length - 1].workoutId;
  return completed
    .filter((s) => s.workoutId === lastWorkoutId)
    .sort((a, b) => a.setNumber - b.setNumber);
}

export async function logSet(
  setId: string,
  patch: Partial<Pick<WorkoutSet, 'weight' | 'reps'>>,
): Promise<void> {
  await getDb().workoutSets.update(setId, {
    ...patch,
    isCompleted: true,
    completedAt: now(),
  });
}

export async function unlogSet(setId: string): Promise<void> {
  await getDb().workoutSets.update(setId, {
    isCompleted: false,
    completedAt: undefined,
  });
}

export async function updateSet(
  setId: string,
  patch: Partial<Omit<WorkoutSet, 'id' | 'workoutId'>>,
): Promise<void> {
  await getDb().workoutSets.update(setId, patch);
}

export async function addSet(
  set: Omit<WorkoutSet, 'id'>,
): Promise<WorkoutSet> {
  const newSet: WorkoutSet = { id: uuid(), ...set };
  await getDb().workoutSets.add(newSet);
  return newSet;
}

export async function deleteSet(id: string): Promise<void> {
  await getDb().workoutSets.delete(id);
}

export async function addExerciseToWorkout(opts: {
  workoutId: string;
  exerciseId: string;
  targetSets?: number;
  repRangeMin?: number;
}): Promise<WorkoutSet[]> {
  const existing = await getSetsForWorkout(opts.workoutId);
  const maxOrder = existing.reduce((m, s) => Math.max(m, s.exerciseOrder), -1);
  const order = maxOrder + 1;
  const last = await getLastSetsForExercise(opts.exerciseId);
  const targetSets = opts.targetSets ?? Math.max(last.length, 3);
  const repsDefault = opts.repRangeMin ?? 8;
  const created: WorkoutSet[] = [];
  for (let i = 0; i < targetSets; i++) {
    const lastForSet = last[i];
    created.push({
      id: uuid(),
      workoutId: opts.workoutId,
      exerciseId: opts.exerciseId,
      exerciseOrder: order,
      setNumber: i + 1,
      weight: lastForSet?.weight ?? 0,
      reps: lastForSet?.reps ?? repsDefault,
      isCompleted: false,
    });
  }
  await getDb().workoutSets.bulkAdd(created);
  return created;
}

// ---------- Settings ----------

const DEFAULT_SETTINGS: Settings = {
  id: 'singleton',
  defaultRestSeconds: 120,
  units: 'kg',
  theme: 'system',
};

// Read-only: returns the singleton row if one exists, otherwise the defaults.
// Must NOT write — getSettings is called inside useLiveQuery, which Dexie wraps
// in a read-only transaction. The row is created on the first updateSettings.
export async function getSettings(): Promise<Settings> {
  const found = await getDb().settings.get('singleton');
  return found ?? DEFAULT_SETTINGS;
}

export async function updateSettings(
  patch: Partial<Omit<Settings, 'id'>>,
): Promise<Settings> {
  const current = await getSettings();
  const next: Settings = { ...current, ...patch, id: 'singleton' };
  await getDb().settings.put(next);
  return next;
}

// ---------- Bulk export / import ----------

export async function exportAll() {
  const [exercises, routines, workouts, workoutSets, settings] =
    await Promise.all([
      getDb().exercises.toArray(),
      getDb().routines.toArray(),
      getDb().workouts.toArray(),
      getDb().workoutSets.toArray(),
      getDb().settings.toArray(),
    ]);
  return {
    version: 1 as const,
    exportedAt: now(),
    exercises,
    routines,
    workouts,
    workoutSets,
    settings,
  };
}

export type ExportPayload = Awaited<ReturnType<typeof exportAll>>;

export async function importAll(payload: ExportPayload): Promise<void> {
  await getDb().transaction(
    'rw',
    [
      getDb().exercises,
      getDb().routines,
      getDb().workouts,
      getDb().workoutSets,
      getDb().settings,
    ],
    async () => {
      await Promise.all([
        getDb().exercises.clear(),
        getDb().routines.clear(),
        getDb().workouts.clear(),
        getDb().workoutSets.clear(),
        getDb().settings.clear(),
      ]);
      await Promise.all([
        getDb().exercises.bulkAdd(payload.exercises),
        getDb().routines.bulkAdd(payload.routines),
        getDb().workouts.bulkAdd(payload.workouts),
        getDb().workoutSets.bulkAdd(payload.workoutSets),
        getDb().settings.bulkAdd(payload.settings),
      ]);
    },
  );
}

export async function clearAll(): Promise<void> {
  await getDb().transaction(
    'rw',
    [
      getDb().exercises,
      getDb().routines,
      getDb().workouts,
      getDb().workoutSets,
      getDb().settings,
    ],
    async () => {
      await Promise.all([
        getDb().exercises.clear(),
        getDb().routines.clear(),
        getDb().workouts.clear(),
        getDb().workoutSets.clear(),
        getDb().settings.clear(),
      ]);
    },
  );
}

// re-export RoutineExercise for convenience
export type { Exercise, Routine, RoutineExercise, Workout, WorkoutSet };
