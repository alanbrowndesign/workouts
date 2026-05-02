import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { createExercise, listExercises } from '@/db/repo';

export function ExercisesIndex() {
  const navigate = useNavigate();
  const exercises = useLiveQuery(() => listExercises(), []);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('');
  const [defaultRestSeconds, setDefaultRestSeconds] = useState(120);

  const filtered =
    exercises?.filter((e) =>
      e.name.toLowerCase().includes(query.toLowerCase()),
    ) ?? [];

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const ex = await createExercise({
      name: trimmed,
      muscleGroup: muscleGroup.trim() || undefined,
      defaultRestSeconds,
    });
    setName('');
    setMuscleGroup('');
    setDefaultRestSeconds(120);
    setCreating(false);
    navigate({ to: '/exercises/$exerciseId', params: { exerciseId: ex.id } });
  };

  return (
    <div>
      <ScreenHeader
        title="Exercises"
        action={
          <Button size="sm" onClick={() => setCreating(true)}>
            New
          </Button>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        <input
          placeholder="Search…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mb-4 w-full rounded-xl bg-bg-row px-4 py-3 outline-none focus:ring-2 focus:ring-accent"
        />

        {filtered.length === 0 ? (
          <EmptyState
            title={query ? 'No matches' : 'No exercises yet'}
            body={
              query
                ? 'Try a different search.'
                : 'Add your first exercise so you can build routines.'
            }
            action={
              !query ? (
                <Button onClick={() => setCreating(true)} size="lg">
                  New exercise
                </Button>
              ) : null
            }
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {filtered.map((ex) => (
              <li key={ex.id}>
                <Link
                  to="/exercises/$exerciseId"
                  params={{ exerciseId: ex.id }}
                  className="row block p-4 active:bg-bg-elevated"
                >
                  <h3 className="font-semibold">{ex.name}</h3>
                  {ex.muscleGroup && (
                    <p className="text-sm text-fg-muted">{ex.muscleGroup}</p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet
        open={creating}
        onClose={() => setCreating(false)}
        title="New exercise"
      >
        <div className="flex flex-col gap-3">
          <label className="block">
            <span className="text-sm text-fg-muted">Name</span>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bench press"
              className="mt-2 w-full rounded-xl bg-bg-row px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-accent"
            />
          </label>
          <label className="block">
            <span className="text-sm text-fg-muted">Muscle group</span>
            <input
              value={muscleGroup}
              onChange={(e) => setMuscleGroup(e.target.value)}
              placeholder="Chest"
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
        <Button onClick={handleCreate} size="lg" className="mt-4 w-full">
          Create
        </Button>
      </Sheet>
    </div>
  );
}
