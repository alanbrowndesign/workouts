import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import {
  getRoutine,
  listExercises,
  startWorkout,
} from '@/db/repo';
import { formatRepRange } from '@/lib/format';

export function RoutineDetail() {
  const { routineId } = useParams({ from: '/routines/$routineId' });
  const navigate = useNavigate();
  const routine = useLiveQuery(() => getRoutine(routineId), [routineId]);
  const exercises = useLiveQuery(() => listExercises(), []);

  if (!routine) {
    return (
      <div>
        <ScreenHeader title="Routine" back={{ to: '/routines' }} />
        <EmptyState title="Routine not found" />
      </div>
    );
  }

  const ordered = [...routine.exercises].sort((a, b) => a.order - b.order);
  const exerciseMap = new Map((exercises ?? []).map((e) => [e.id, e]));

  const handleStart = async () => {
    if (!routine) return;
    const { workout } = await startWorkout({ routine });
    navigate({
      to: '/workouts/$workoutId/log',
      params: { workoutId: workout.id },
    });
  };

  return (
    <div className="pb-32">
      <ScreenHeader
        title={routine.name}
        back={{ to: '/routines' }}
        action={
          <Link
            to="/routines/$routineId/edit"
            params={{ routineId: routine.id }}
            className="text-accent"
          >
            Edit
          </Link>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        {ordered.length === 0 ? (
          <EmptyState
            title="No exercises yet"
            body="Add exercises so you can run this routine."
            action={
              <Link
                to="/routines/$routineId/edit"
                params={{ routineId: routine.id }}
              >
                <Button size="lg">Add exercises</Button>
              </Link>
            }
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {ordered.map((re) => {
              const ex = exerciseMap.get(re.exerciseId);
              return (
                <li key={re.exerciseId} className="row p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="truncate font-semibold">
                      {ex?.name ?? 'Unknown exercise'}
                    </h3>
                    <span className="text-sm text-fg-muted">
                      {re.targetSets}×{formatRepRange(re.repRangeMin, re.repRangeMax)}
                    </span>
                  </div>
                  {re.notes && (
                    <p className="mt-1 text-sm text-fg-muted">{re.notes}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {ordered.length > 0 && (
        <div
          className="fixed bottom-16 left-0 right-0 z-10 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur"
          style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom))' }}
        >
          <div className="mx-auto max-w-3xl">
            <Button onClick={handleStart} size="lg" className="w-full">
              Start workout
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
