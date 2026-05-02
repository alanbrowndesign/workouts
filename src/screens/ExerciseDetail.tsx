import { useMemo, useState } from 'react';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, parseISO } from 'date-fns';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import { Stepper } from '@/components/Stepper';
import { Sheet } from '@/components/Sheet';
import {
  deleteExercise,
  getExercise,
  getSetsForExercise,
  getSettings,
  listWorkouts,
  updateExercise,
} from '@/db/repo';
import { buildSeriesByWorkout, computeExercisePRs } from '@/db/derived';
import { formatWeight } from '@/lib/format';

type Metric = 'oneRm' | 'maxWeight' | 'volume';

export function ExerciseDetail() {
  const { exerciseId } = useParams({ from: '/exercises/$exerciseId' });
  const navigate = useNavigate();
  const exercise = useLiveQuery(() => getExercise(exerciseId), [exerciseId]);
  const sets = useLiveQuery(() => getSetsForExercise(exerciseId), [exerciseId]);
  const workouts = useLiveQuery(() => listWorkouts(), []);
  const settings = useLiveQuery(() => getSettings(), []);
  const [metric, setMetric] = useState<Metric>('oneRm');
  const [editing, setEditing] = useState(false);

  const series = useMemo(
    () => (sets ? buildSeriesByWorkout(sets) : []),
    [sets],
  );
  const prs = useMemo(
    () => (sets ? computeExercisePRs(sets) : null),
    [sets],
  );

  if (!exercise) {
    return (
      <div>
        <ScreenHeader title="Exercise" back={{ to: '/exercises' }} />
      </div>
    );
  }

  const units = settings?.units ?? 'kg';
  const workoutMap = new Map((workouts ?? []).map((w) => [w.id, w]));

  return (
    <div>
      <ScreenHeader
        title={exercise.name}
        subtitle={exercise.muscleGroup}
        back={{ to: '/exercises' }}
        action={
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            Edit
          </Button>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        <div className="grid grid-cols-3 gap-2">
          <Stat
            label="Best weight"
            value={
              prs?.bestWeight
                ? formatWeight(prs.bestWeight.weight, units)
                : '—'
            }
            sub={prs?.bestWeight ? `× ${prs.bestWeight.reps}` : undefined}
          />
          <Stat
            label="Best reps"
            value={prs?.bestReps ? `${prs.bestReps.reps}` : '—'}
            sub={
              prs?.bestReps
                ? `@ ${formatWeight(prs.bestReps.weight, units)}`
                : undefined
            }
          />
          <Stat
            label="Est. 1RM"
            value={
              prs?.bestEstimatedOneRm
                ? formatWeight(prs.bestEstimatedOneRm.oneRm, units)
                : '—'
            }
          />
        </div>

        <div className="mt-6 card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Progress</h2>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as Metric)}
              className="rounded-lg bg-bg-row px-3 py-1.5 text-sm"
            >
              <option value="oneRm">Est. 1RM</option>
              <option value="maxWeight">Max weight</option>
              <option value="volume">Volume</option>
            </select>
          </div>

          {series.length === 0 ? (
            <p className="py-8 text-center text-fg-muted">
              Log this exercise to build your chart.
            </p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={series.map((p) => ({
                    ...p,
                    label: format(parseISO(p.date), 'd MMM'),
                  }))}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid stroke="#2c2c2e" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    stroke="#98989f"
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis stroke="#98989f" tick={{ fontSize: 11 }} width={40} />
                  <Tooltip
                    contentStyle={{
                      background: '#1c1c1e',
                      border: '1px solid #2c2c2e',
                      borderRadius: 8,
                    }}
                    labelStyle={{ color: '#f5f5f7' }}
                  />
                  <Line
                    type="monotone"
                    dataKey={metric}
                    stroke="#0a84ff"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#0a84ff' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <h2 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wide text-fg-muted">
          History
        </h2>
        {!sets || sets.length === 0 ? (
          <p className="text-fg-muted">No history yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {[...sets].reverse().map((s) => {
              const w = workoutMap.get(s.workoutId);
              return (
                <li
                  key={s.id}
                  className="row flex items-center justify-between p-3"
                >
                  <div>
                    <div className="font-medium tabular-nums">
                      {formatWeight(s.weight, units)} × {s.reps}
                    </div>
                    {w && (
                      <div className="text-xs text-fg-muted">
                        {format(parseISO(w.startedAt), "d MMM yyyy")} ·{' '}
                        {w.name}
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-fg-subtle">
                    Set {s.setNumber}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ExerciseEditSheet
        open={editing}
        onClose={() => setEditing(false)}
        exercise={exercise}
        onDelete={async () => {
          await deleteExercise(exercise.id);
          navigate({ to: '/exercises' });
        }}
      />
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="card p-3">
      <div className="text-xs uppercase tracking-wide text-fg-subtle">
        {label}
      </div>
      <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-fg-muted">{sub}</div>}
    </div>
  );
}

function ExerciseEditSheet({
  open,
  onClose,
  exercise,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  exercise: import('@/db/types').Exercise;
  onDelete: () => void;
}) {
  const [name, setName] = useState(exercise.name);
  const [muscleGroup, setMuscleGroup] = useState(exercise.muscleGroup ?? '');
  const [defaultRestSeconds, setDefaultRestSeconds] = useState(
    exercise.defaultRestSeconds,
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleSave = async () => {
    await updateExercise(exercise.id, {
      name: name.trim() || exercise.name,
      muscleGroup: muscleGroup.trim() || undefined,
      defaultRestSeconds,
    });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Edit exercise">
      <div className="flex flex-col gap-3">
        <label className="block">
          <span className="text-sm text-fg-muted">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 w-full rounded-xl bg-bg-row px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-accent"
          />
        </label>
        <label className="block">
          <span className="text-sm text-fg-muted">Muscle group</span>
          <input
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value)}
            className="mt-2 w-full rounded-xl bg-bg-row px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-accent"
          />
        </label>
        <label className="block">
          <span className="text-sm text-fg-muted">Default rest (sec)</span>
          <div className="mt-2">
            <Stepper
              value={defaultRestSeconds}
              step={15}
              min={0}
              max={600}
              onChange={setDefaultRestSeconds}
              ariaLabel="Default rest seconds"
            />
          </div>
        </label>
      </div>
      <Button onClick={handleSave} size="lg" className="mt-4 w-full">
        Save
      </Button>
      {confirmingDelete ? (
        <Button
          variant="danger"
          size="lg"
          className="mt-2 w-full"
          onClick={onDelete}
        >
          Tap again to delete
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="md"
          className="mt-2 w-full"
          onClick={() => setConfirmingDelete(true)}
        >
          Delete exercise
        </Button>
      )}
    </Sheet>
  );
}
