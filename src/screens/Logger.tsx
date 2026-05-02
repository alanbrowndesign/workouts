import { useMemo, useState } from 'react';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { SetRow } from '@/components/SetRow';
import {
  addExerciseToWorkout,
  addSet,
  finishWorkout,
  getExercise,
  getRoutine,
  getSetsForWorkout,
  getSettings,
  getWorkout,
  listExercises,
  unlogSet,
  updateSet,
  logSet,
} from '@/db/repo';
import { isPRSet, summariseWorkout } from '@/db/derived';
import { useRestTimer } from '@/stores/restTimer';
import { successHaptic } from '@/lib/haptics';
import { formatWeight } from '@/lib/format';
import type { WorkoutSet } from '@/db/types';

export function Logger() {
  const { workoutId } = useParams({ from: '/workouts/$workoutId/log' });
  const navigate = useNavigate();
  const startTimer = useRestTimer((s) => s.start);

  const workout = useLiveQuery(() => getWorkout(workoutId), [workoutId]);
  const sets = useLiveQuery(() => getSetsForWorkout(workoutId), [workoutId]);
  const routine = useLiveQuery(
    () => (workout?.routineId ? getRoutine(workout.routineId) : undefined),
    [workout?.routineId],
  );
  const exercises = useLiveQuery(() => listExercises(), []);
  const settings = useLiveQuery(() => getSettings(), []);

  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const groups = useMemo(() => {
    if (!sets) return [];
    const map = new Map<number, { exerciseId: string; sets: WorkoutSet[] }>();
    for (const s of sets) {
      const g = map.get(s.exerciseOrder) ?? {
        exerciseId: s.exerciseId,
        sets: [],
      };
      g.sets.push(s);
      map.set(s.exerciseOrder, g);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a - b)
      .map(([order, g]) => ({ order, ...g }));
  }, [sets]);

  if (!workout) return null;

  const exerciseMap = new Map((exercises ?? []).map((e) => [e.id, e]));
  const units = settings?.units ?? 'kg';

  const handleLog = async (
    set: WorkoutSet,
    nextWeight: number,
    nextReps: number,
  ) => {
    await logSet(set.id, { weight: nextWeight, reps: nextReps });
    successHaptic();
    const ex = await getExercise(set.exerciseId);
    const routineEntry = routine?.exercises.find(
      (re) => re.exerciseId === set.exerciseId,
    );
    const rest =
      routineEntry?.restSeconds ??
      ex?.defaultRestSeconds ??
      settings?.defaultRestSeconds ??
      120;
    if (rest > 0) startTimer(rest, set.exerciseId);
  };

  const handleAddUnplanned = async (group: {
    exerciseId: string;
    order: number;
    sets: WorkoutSet[];
  }) => {
    const last = group.sets[group.sets.length - 1];
    await addSet({
      workoutId,
      exerciseId: group.exerciseId,
      exerciseOrder: group.order,
      setNumber: last ? last.setNumber + 1 : 1,
      weight: last?.weight ?? 0,
      reps: last?.reps ?? 0,
      isCompleted: false,
    });
  };

  return (
    <div className="min-h-full bg-bg pb-32">
      <ScreenHeader
        title={workout.name}
        back={{ to: '/routines' }}
        action={
          <Button size="sm" onClick={() => setFinishing(true)}>
            Finish
          </Button>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        {groups.length === 0 ? (
          <p className="py-8 text-center text-fg-muted">
            No exercises yet. Tap + to add one.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {groups.map((group) => {
              const ex = exerciseMap.get(group.exerciseId);
              const routineEntry = routine?.exercises.find(
                (re) => re.exerciseId === group.exerciseId,
              );
              return (
                <ExerciseGroupCard
                  key={`${group.order}-${group.exerciseId}`}
                  exerciseName={ex?.name ?? 'Unknown'}
                  units={units}
                  sets={group.sets}
                  history={sets ?? []}
                  repRangeMin={routineEntry?.repRangeMin}
                  repRangeMax={routineEntry?.repRangeMax}
                  exerciseId={group.exerciseId}
                  onLog={handleLog}
                  onUnlog={(s) => unlogSet(s.id)}
                  onWeightChange={(s, v) => updateSet(s.id, { weight: v })}
                  onRepsChange={(s, v) => updateSet(s.id, { reps: v })}
                  onAddSet={() => handleAddUnplanned(group)}
                />
              );
            })}
          </ul>
        )}

        <Button
          variant="secondary"
          size="lg"
          className="mt-6 w-full"
          onClick={() => setPicking(true)}
        >
          + Add exercise
        </Button>
      </div>

      <Sheet
        open={picking}
        onClose={() => setPicking(false)}
        title="Add exercise"
      >
        <ExercisePicker
          excludeIds={groups.map((g) => g.exerciseId)}
          allExercises={exercises ?? []}
          onPick={async (id) => {
            await addExerciseToWorkout({ workoutId, exerciseId: id });
            setPicking(false);
          }}
        />
      </Sheet>

      <Sheet
        open={finishing}
        onClose={() => setFinishing(false)}
        title="Finish workout"
      >
        <FinishSummary
          sets={sets ?? []}
          startedAt={workout.startedAt}
          units={units}
          onCancel={() => setFinishing(false)}
          onConfirm={async () => {
            await finishWorkout(workout.id);
            navigate({
              to: '/workouts/$workoutId',
              params: { workoutId: workout.id },
            });
          }}
        />
      </Sheet>
    </div>
  );
}

function ExerciseGroupCard({
  exerciseName,
  exerciseId,
  units,
  sets,
  history,
  repRangeMin,
  repRangeMax,
  onLog,
  onUnlog,
  onWeightChange,
  onRepsChange,
  onAddSet,
}: {
  exerciseName: string;
  exerciseId: string;
  units: 'kg' | 'lb';
  sets: WorkoutSet[];
  history: WorkoutSet[];
  repRangeMin?: number;
  repRangeMax?: number;
  onLog: (s: WorkoutSet, w: number, r: number) => void;
  onUnlog: (s: WorkoutSet) => void;
  onWeightChange: (s: WorkoutSet, v: number) => void;
  onRepsChange: (s: WorkoutSet, v: number) => void;
  onAddSet: () => void;
}) {
  // last-session summary: take the most recent completed set per setNumber
  // for this exercise from any prior workout.
  const priorSets = history.filter(
    (s) =>
      s.exerciseId === exerciseId &&
      s.isCompleted &&
      !sets.some((cur) => cur.id === s.id),
  );

  const lastWorkoutId = priorSets[priorSets.length - 1]?.workoutId;
  const lastSummary = lastWorkoutId
    ? priorSets
        .filter((s) => s.workoutId === lastWorkoutId)
        .sort((a, b) => a.setNumber - b.setNumber)
    : [];

  const lastSummaryText =
    lastSummary.length > 0
      ? `Last: ${lastSummary.length}×${lastSummary[0].reps} @ ${formatWeight(
          lastSummary[0].weight,
          units,
        )}`
      : null;

  return (
    <li className="card p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold">{exerciseName}</h3>
          {lastSummaryText && (
            <p className="text-xs text-fg-muted">{lastSummaryText}</p>
          )}
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {sets.map((s) => (
          <SetRow
            key={s.id}
            set={s}
            units={units}
            repRangeMin={repRangeMin}
            repRangeMax={repRangeMax}
            isPR={isPRSet(s, history)}
            onLog={(w, r) => onLog(s, w, r)}
            onUnlog={() => onUnlog(s)}
            onWeightChange={(v) => onWeightChange(s, v)}
            onRepsChange={(v) => onRepsChange(s, v)}
          />
        ))}
      </ul>
      <button
        onClick={onAddSet}
        className="tap-target mt-2 w-full rounded-xl border border-dashed border-border py-2 text-sm text-accent active:bg-bg-row"
      >
        + Add set
      </button>
    </li>
  );
}

function ExercisePicker({
  excludeIds,
  allExercises,
  onPick,
}: {
  excludeIds: string[];
  allExercises: { id: string; name: string }[];
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const excludeSet = new Set(excludeIds);
  const filtered = allExercises.filter(
    (e) =>
      !excludeSet.has(e.id) &&
      e.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div>
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search…"
        className="mb-3 w-full rounded-xl bg-bg-row px-4 py-3 outline-none focus:ring-2 focus:ring-accent"
      />
      <ul className="max-h-80 overflow-y-auto">
        {filtered.map((ex) => (
          <li key={ex.id}>
            <button
              onClick={() => onPick(ex.id)}
              className="tap-target w-full rounded-xl bg-bg-row px-4 py-3 text-left active:bg-bg-elevated"
            >
              {ex.name}
            </button>
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="px-3 py-6 text-center text-fg-muted">No matches.</li>
        )}
      </ul>
    </div>
  );
}

function FinishSummary({
  sets,
  startedAt,
  units,
  onCancel,
  onConfirm,
}: {
  sets: WorkoutSet[];
  startedAt: string;
  units: 'kg' | 'lb';
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const summary = summariseWorkout(sets, startedAt, undefined);
  const liveDuration = Math.max(
    0,
    Math.round((Date.now() - new Date(startedAt).getTime()) / 60000),
  );
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        <SummaryStat label="Sets" value={`${summary.totalSets}`} />
        <SummaryStat
          label="Volume"
          value={formatWeight(summary.totalVolume, units)}
        />
        <SummaryStat label="Duration" value={`${liveDuration}m`} />
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" size="lg" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="lg" variant="success" className="flex-1" onClick={onConfirm}>
          Save workout
        </Button>
      </div>
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-bg-row p-3 text-center">
      <div className="text-xs uppercase tracking-wide text-fg-subtle">
        {label}
      </div>
      <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
    </div>
  );
}
