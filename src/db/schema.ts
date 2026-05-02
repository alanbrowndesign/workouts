// Zod schema for import-validation. We only ever validate untrusted JSON
// from the import flow against this — internal writes go through the
// repo which is already typed.

import { z } from 'zod';

const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  muscleGroup: z.string().optional(),
  notes: z.string().optional(),
  defaultRestSeconds: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const routineExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  order: z.number().int().nonnegative(),
  targetSets: z.number().int().positive(),
  repRangeMin: z.number().int().nonnegative(),
  repRangeMax: z.number().int().nonnegative(),
  restSeconds: z.number().int().nonnegative().optional(),
  notes: z.string().optional(),
});

const routineSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  exercises: z.array(routineExerciseSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const workoutSchema = z.object({
  id: z.string().min(1),
  routineId: z.string().optional(),
  name: z.string(),
  startedAt: z.string(),
  completedAt: z.string().optional(),
  notes: z.string().optional(),
});

const workoutSetSchema = z.object({
  id: z.string().min(1),
  workoutId: z.string().min(1),
  exerciseId: z.string().min(1),
  exerciseOrder: z.number().int().nonnegative(),
  setNumber: z.number().int().positive(),
  weight: z.number().nonnegative(),
  reps: z.number().int().nonnegative(),
  isCompleted: z.boolean(),
  notes: z.string().optional(),
  completedAt: z.string().optional(),
});

const settingsSchema = z.object({
  id: z.literal('singleton'),
  defaultRestSeconds: z.number().int().nonnegative(),
  units: z.enum(['kg', 'lb']),
  theme: z.enum(['system', 'light', 'dark']),
  lastExportAt: z.string().optional(),
});

export const exportPayloadSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  exercises: z.array(exerciseSchema),
  routines: z.array(routineSchema),
  workouts: z.array(workoutSchema),
  workoutSets: z.array(workoutSetSchema),
  settings: z.array(settingsSchema),
});
