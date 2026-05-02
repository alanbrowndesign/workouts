import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, parseISO } from 'date-fns';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Sheet } from '@/components/Sheet';
import {
  createRoutine,
  deleteRoutine,
  listRoutines,
  listWorkouts,
  startWorkout,
} from '@/db/repo';
import { useLongPress } from '@/lib/longPress';

export function RoutinesIndex() {
  const navigate = useNavigate();
  const routines = useLiveQuery(() => listRoutines(), []);
  const workouts = useLiveQuery(() => listWorkouts(), []);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const r = await createRoutine({ name: trimmed, exercises: [] });
    setName('');
    setCreating(false);
    navigate({ to: '/routines/$routineId', params: { routineId: r.id } });
  };

  return (
    <div>
      <ScreenHeader
        title="Routines"
        action={
          <Button size="sm" onClick={() => setCreating(true)}>
            New
          </Button>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        {routines && routines.length === 0 && (
          <EmptyState
            title="No routines yet"
            body="Build a routine once and run it whenever you train."
            action={
              <Button onClick={() => setCreating(true)} size="lg">
                Create your first routine
              </Button>
            }
          />
        )}

        <ul className="flex flex-col gap-3">
          {routines?.map((r) => {
            const lastWorkout = workouts?.find((w) => w.routineId === r.id);
            return (
              <RoutineCard
                key={r.id}
                routine={r}
                lastWorkoutAt={lastWorkout?.startedAt}
                onStart={async () => {
                  const { workout } = await startWorkout({ routine: r });
                  navigate({
                    to: '/workouts/$workoutId/log',
                    params: { workoutId: workout.id },
                  });
                }}
                onDelete={() => deleteRoutine(r.id)}
              />
            );
          })}
        </ul>
      </div>

      <Sheet
        open={creating}
        onClose={() => setCreating(false)}
        title="New routine"
      >
        <label className="block">
          <span className="text-sm text-fg-muted">Name</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Push Day"
            className="mt-2 w-full rounded-xl bg-bg-row px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-accent"
          />
        </label>
        <Button onClick={handleCreate} size="lg" className="mt-4 w-full">
          Create
        </Button>
      </Sheet>
    </div>
  );
}

type CardProps = {
  routine: { id: string; name: string; exercises: { exerciseId: string }[] };
  lastWorkoutAt: string | undefined;
  onStart: () => void;
  onDelete: () => void;
};

function RoutineCard({ routine, lastWorkoutAt, onStart, onDelete }: CardProps) {
  const [confirming, setConfirming] = useState(false);
  const longPress = useLongPress(() => setConfirming(true));

  // Auto-dismiss the confirm if the user does nothing.
  useEffect(() => {
    if (!confirming) return;
    const id = window.setTimeout(() => setConfirming(false), 4000);
    return () => window.clearTimeout(id);
  }, [confirming]);

  return (
    <li className="card relative overflow-hidden">
      <Link
        to="/routines/$routineId"
        params={{ routineId: routine.id }}
        className="block p-4 active:bg-bg-row"
        {...longPress}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold">{routine.name}</h3>
            <p className="text-sm text-fg-muted">
              {routine.exercises.length} exercise
              {routine.exercises.length === 1 ? '' : 's'}
              {lastWorkoutAt && (
                <>
                  {' · last '}
                  {format(parseISO(lastWorkoutAt), 'd MMM')}
                </>
              )}
            </p>
          </div>
          <Button
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onStart();
            }}
          >
            Start
          </Button>
        </div>
      </Link>
      {confirming && (
        <div className="absolute inset-0 flex items-center justify-end gap-2 bg-bg-card/95 px-4 animate-fade-in">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setConfirming(false)}
          >
            Cancel
          </Button>
          <Button size="sm" variant="danger" onClick={onDelete}>
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}
