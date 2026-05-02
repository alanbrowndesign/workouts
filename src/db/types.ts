// Domain types for the workout tracker. All IDs are UUID strings; all
// timestamps are ISO 8601. Weights are stored in kilograms internally —
// unit display is a render-time concern.

export type Exercise = {
  id: string;
  name: string;
  muscleGroup?: string;
  notes?: string;
  defaultRestSeconds: number;
  createdAt: string;
  updatedAt: string;
};

export type RoutineExercise = {
  exerciseId: string;
  order: number;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds?: number;
  notes?: string;
};

export type Routine = {
  id: string;
  name: string;
  exercises: RoutineExercise[];
  createdAt: string;
  updatedAt: string;
};

export type Workout = {
  id: string;
  routineId?: string;
  name: string;
  startedAt: string;
  completedAt?: string;
  notes?: string;
};

export type WorkoutSet = {
  id: string;
  workoutId: string;
  exerciseId: string;
  exerciseOrder: number;
  setNumber: number;
  weight: number;
  reps: number;
  isCompleted: boolean;
  notes?: string;
  completedAt?: string;
};

export type Settings = {
  id: 'singleton';
  defaultRestSeconds: number;
  units: 'kg' | 'lb';
  theme: 'system' | 'light' | 'dark';
  lastExportAt?: string;
};
