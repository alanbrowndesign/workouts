import Dexie, { type Table } from 'dexie';
import type {
  Exercise,
  Routine,
  Settings,
  Workout,
  WorkoutSet,
} from './types';

class WorkoutsDB extends Dexie {
  exercises!: Table<Exercise, string>;
  routines!: Table<Routine, string>;
  workouts!: Table<Workout, string>;
  workoutSets!: Table<WorkoutSet, string>;
  settings!: Table<Settings, string>;

  constructor(name = 'workouts') {
    super(name);
    this.version(1).stores({
      exercises: 'id, name, updatedAt',
      routines: 'id, name, updatedAt',
      workouts: 'id, routineId, startedAt, completedAt',
      workoutSets: 'id, workoutId, exerciseId, completedAt, [workoutId+exerciseOrder+setNumber]',
      settings: 'id',
    });
  }
}

export const db = new WorkoutsDB();

// Allow tests to swap in a fresh in-memory DB.
let active: WorkoutsDB = db;
export function getDb(): WorkoutsDB {
  return active;
}
export function setDb(next: WorkoutsDB): void {
  active = next;
}
export { WorkoutsDB };
