import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import {
  deleteWorkout,
  getSetsForWorkout,
  getSettings,
  getWorkout,
  listExercises,
} from '@/db/repo';
import { summariseWorkout } from '@/db/derived';
import { formatWeight } from '@/lib/format';

export function WorkoutDetail() {
  const { workoutId } = useParams({ from: '/workouts/$workoutId' });
  const navigate = useNavigate();
  const workout = useLiveQuery(() => getWorkout(workoutId), [workoutId]);
  const sets = useLiveQuery(() => getSetsForWorkout(workoutId), [workoutId]);
  const exercises = useLiveQuery(() => listExercises(), []);
  const settings = useLiveQuery(() => getSettings(), []);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!workout || !sets) {
    return <ScreenHeader title="Workout" back={{ to: '/calendar' }} />;
  }

  const exerciseMap = new Map((exercises ?? []).map((e) => [e.id, e]));
  const summary = summariseWorkout(sets, workout.startedAt, workout.completedAt);
  const units = settings?.units ?? 'kg';

  // group by exerciseOrder while preserving exerciseId
  const groups = new Map<number, { exerciseId: string; sets: typeof sets }>();
  for (const s of sets) {
    const g = groups.get(s.exerciseOrder) ?? { exerciseId: s.exerciseId, sets: [] };
    g.sets.push(s);
    groups.set(s.exerciseOrder, g);
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => a - b);

  const isOpen = !workout.completedAt;

  return (
    <div>
      <ScreenHeader
        title={workout.name}
        subtitle={format(parseISO(workout.startedAt), "EEE, d MMM yyyy 'at' p")}
        back={{ to: '/calendar' }}
        action={
          isOpen ? (
            <Link
              to="/workouts/$workoutId/log"
              params={{ workoutId: workout.id }}
              className="text-accent"
            >
              Resume
            </Link>
          ) : null
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Sets" value={`${summary.totalSets}`} />
          <Stat
            label="Volume"
            value={formatWeight(summary.totalVolume, units)}
          />
          <Stat
            label="Duration"
            value={
              summary.durationMinutes != null
                ? `${summary.durationMinutes}m`
                : '—'
            }
          />
        </div>

        <ul className="mt-6 flex flex-col gap-3">
          {ordered.map(([order, g]) => {
            const ex = exerciseMap.get(g.exerciseId);
            return (
              <li key={order} className="card p-4">
                <h3 className="mb-2 font-semibold">
                  {ex?.name ?? 'Unknown'}
                </h3>
                <ul className="flex flex-col gap-1">
                  {g.sets.map((s) => (
                    <li
                      key={s.id}
                      className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm tabular-nums ${
                        s.isCompleted ? 'bg-bg-row' : 'bg-bg-row/40'
                      }`}
                    >
                      <span className="text-fg-muted">Set {s.setNumber}</span>
                      <span>
                        {formatWeight(s.weight, units)} × {s.reps}
                        {!s.isCompleted && (
                          <span className="ml-2 text-xs text-fg-subtle">
                            (skipped)
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>

        <div className="mt-8">
          {confirmingDelete ? (
            <Button
              variant="danger"
              size="lg"
              className="w-full"
              onClick={async () => {
                await deleteWorkout(workout.id);
                navigate({ to: '/calendar' });
              }}
            >
              Tap again to delete workout
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="md"
              className="w-full"
              onClick={() => setConfirmingDelete(true)}
            >
              Delete workout
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-3 text-center">
      <div className="text-xs uppercase tracking-wide text-fg-subtle">
        {label}
      </div>
      <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
    </div>
  );
}
