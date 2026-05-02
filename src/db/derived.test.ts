import { describe, expect, it } from 'vitest';
import {
  buildSeriesByWorkout,
  computeExercisePRs,
  estimatedOneRepMax,
  isPRSet,
  summariseWorkout,
} from './derived';
import type { WorkoutSet } from './types';

const baseSet = (over: Partial<WorkoutSet>): WorkoutSet => ({
  id: 'a',
  workoutId: 'w1',
  exerciseId: 'e1',
  exerciseOrder: 0,
  setNumber: 1,
  weight: 100,
  reps: 5,
  isCompleted: true,
  completedAt: '2026-01-01T10:00:00.000Z',
  ...over,
});

describe('estimatedOneRepMax (Epley)', () => {
  it('returns weight at one rep', () => {
    expect(estimatedOneRepMax(100, 1)).toBe(100);
  });
  it('returns 0 for 0 reps', () => {
    expect(estimatedOneRepMax(100, 0)).toBe(0);
  });
  it('matches Epley formula otherwise', () => {
    expect(estimatedOneRepMax(100, 5)).toBeCloseTo(116.667, 2);
    expect(estimatedOneRepMax(80, 10)).toBeCloseTo(106.667, 2);
  });
});

describe('computeExercisePRs', () => {
  it('returns nulls when no completed sets', () => {
    const result = computeExercisePRs([
      baseSet({ id: 'p', isCompleted: false }),
    ]);
    expect(result.bestWeight).toBeNull();
    expect(result.bestReps).toBeNull();
    expect(result.bestEstimatedOneRm).toBeNull();
  });

  it('finds best weight, best reps, and best 1RM independently', () => {
    const sets = [
      baseSet({ id: 'a', weight: 100, reps: 5 }),
      baseSet({ id: 'b', weight: 120, reps: 3 }),
      baseSet({ id: 'c', weight: 80, reps: 12 }),
    ];
    const result = computeExercisePRs(sets);
    expect(result.bestWeight?.setId).toBe('b');
    expect(result.bestReps?.setId).toBe('c');
    // Epley: 120*1.1=132, 100*(1+5/30)=116.67, 80*(1+12/30)=112
    expect(result.bestEstimatedOneRm?.setId).toBe('b');
  });
});

describe('isPRSet', () => {
  it('flags first completed set as PR', () => {
    const candidate = baseSet({ id: 'first' });
    expect(isPRSet(candidate, [candidate])).toBe(true);
  });
  it('does not flag non-completed sets', () => {
    const candidate = baseSet({ id: 'p', isCompleted: false });
    expect(isPRSet(candidate, [candidate])).toBe(false);
  });
  it('flags only when 1RM exceeds all prior', () => {
    const prior = baseSet({ id: 'old', weight: 100, reps: 5 });
    const better = baseSet({ id: 'new', weight: 105, reps: 5 });
    const worse = baseSet({ id: 'new', weight: 90, reps: 5 });
    expect(isPRSet(better, [prior, better])).toBe(true);
    expect(isPRSet(worse, [prior, worse])).toBe(false);
  });
});

describe('buildSeriesByWorkout', () => {
  it('produces one point per workout, sorted by date', () => {
    const sets: WorkoutSet[] = [
      baseSet({
        id: 'a',
        workoutId: 'w2',
        weight: 100,
        reps: 5,
        completedAt: '2026-01-10T10:00:00.000Z',
      }),
      baseSet({
        id: 'b',
        workoutId: 'w1',
        weight: 95,
        reps: 5,
        completedAt: '2026-01-03T10:00:00.000Z',
      }),
      baseSet({
        id: 'c',
        workoutId: 'w1',
        weight: 95,
        reps: 6,
        completedAt: '2026-01-03T10:05:00.000Z',
      }),
    ];
    const points = buildSeriesByWorkout(sets);
    expect(points).toHaveLength(2);
    expect(points[0].workoutId).toBe('w1');
    expect(points[1].workoutId).toBe('w2');
    expect(points[0].volume).toBe(95 * 5 + 95 * 6);
    expect(points[1].maxWeight).toBe(100);
  });
});

describe('summariseWorkout', () => {
  it('sums volume across completed sets only', () => {
    const sets: WorkoutSet[] = [
      baseSet({ id: 'a', weight: 100, reps: 5 }),
      baseSet({ id: 'b', weight: 100, reps: 5, isCompleted: false }),
    ];
    const summary = summariseWorkout(
      sets,
      '2026-01-01T10:00:00.000Z',
      '2026-01-01T10:30:00.000Z',
    );
    expect(summary.totalSets).toBe(1);
    expect(summary.totalVolume).toBe(500);
    expect(summary.uniqueExercises).toBe(1);
    expect(summary.durationMinutes).toBe(30);
  });
});
