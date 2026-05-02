// Derived calculations. PRs, 1RM estimates, and aggregates are computed
// on read from raw WorkoutSet rows — there is no PersonalRecord table.
// Caching can be added later if profiling shows a problem.

import type { WorkoutSet } from './types';

// Epley formula. Returns 0 for zero-rep sets.
export function estimatedOneRepMax(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export type ExercisePRs = {
  bestWeight: { weight: number; reps: number; setId: string } | null;
  bestReps: { weight: number; reps: number; setId: string } | null;
  bestEstimatedOneRm: { weight: number; reps: number; oneRm: number; setId: string } | null;
};

export function computeExercisePRs(sets: WorkoutSet[]): ExercisePRs {
  const completed = sets.filter((s) => s.isCompleted);
  if (completed.length === 0) {
    return { bestWeight: null, bestReps: null, bestEstimatedOneRm: null };
  }

  let bestWeight: ExercisePRs['bestWeight'] = null;
  let bestReps: ExercisePRs['bestReps'] = null;
  let bestEstimatedOneRm: ExercisePRs['bestEstimatedOneRm'] = null;

  for (const s of completed) {
    if (!bestWeight || s.weight > bestWeight.weight) {
      bestWeight = { weight: s.weight, reps: s.reps, setId: s.id };
    }
    if (!bestReps || s.reps > bestReps.reps) {
      bestReps = { weight: s.weight, reps: s.reps, setId: s.id };
    }
    const oneRm = estimatedOneRepMax(s.weight, s.reps);
    if (!bestEstimatedOneRm || oneRm > bestEstimatedOneRm.oneRm) {
      bestEstimatedOneRm = {
        weight: s.weight,
        reps: s.reps,
        oneRm,
        setId: s.id,
      };
    }
  }

  return { bestWeight, bestReps, bestEstimatedOneRm };
}

export type SeriesPoint = {
  workoutId: string;
  date: string; // ISO
  oneRm: number;
  maxWeight: number;
  volume: number;
};

// Group completed sets by workout and produce one point per workout for charting.
export function buildSeriesByWorkout(sets: WorkoutSet[]): SeriesPoint[] {
  const byWorkout = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    if (!s.isCompleted) continue;
    const arr = byWorkout.get(s.workoutId) ?? [];
    arr.push(s);
    byWorkout.set(s.workoutId, arr);
  }

  const points: SeriesPoint[] = [];
  for (const [workoutId, group] of byWorkout) {
    let maxWeight = 0;
    let oneRm = 0;
    let volume = 0;
    let date = '';
    for (const s of group) {
      maxWeight = Math.max(maxWeight, s.weight);
      oneRm = Math.max(oneRm, estimatedOneRepMax(s.weight, s.reps));
      volume += s.weight * s.reps;
      if ((s.completedAt ?? '') > date) date = s.completedAt ?? '';
    }
    points.push({ workoutId, date, oneRm, maxWeight, volume });
  }

  return points.sort((a, b) => a.date.localeCompare(b.date));
}

export type WorkoutSummary = {
  totalSets: number;
  totalVolume: number;
  uniqueExercises: number;
  durationMinutes: number | null;
};

export function summariseWorkout(
  sets: WorkoutSet[],
  startedAt: string,
  completedAt: string | undefined,
): WorkoutSummary {
  const completed = sets.filter((s) => s.isCompleted);
  const totalVolume = completed.reduce((sum, s) => sum + s.weight * s.reps, 0);
  const uniqueExercises = new Set(completed.map((s) => s.exerciseId)).size;
  let durationMinutes: number | null = null;
  if (completedAt) {
    const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
    durationMinutes = Math.max(0, Math.round(ms / 60000));
  }
  return {
    totalSets: completed.length,
    totalVolume,
    uniqueExercises,
    durationMinutes,
  };
}

// True if the candidate set strictly improves on every prior completed set
// for the same exercise. Used to flag PR rows in the logger.
export function isPRSet(candidate: WorkoutSet, history: WorkoutSet[]): boolean {
  if (!candidate.isCompleted) return false;
  const prior = history.filter(
    (s) =>
      s.id !== candidate.id &&
      s.exerciseId === candidate.exerciseId &&
      s.isCompleted,
  );
  if (prior.length === 0) return candidate.weight > 0 && candidate.reps > 0;
  const candidateOneRm = estimatedOneRepMax(candidate.weight, candidate.reps);
  return prior.every(
    (s) => estimatedOneRepMax(s.weight, s.reps) < candidateOneRm,
  );
}
