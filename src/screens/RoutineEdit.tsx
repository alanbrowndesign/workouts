import { useEffect, useState } from 'react';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import {
  createExercise,
  getRoutine,
  listExercises,
  updateRoutine,
} from '@/db/repo';
import type { RoutineExercise } from '@/db/types';

export function RoutineEdit() {
  const { routineId } = useParams({ from: '/routines/$routineId/edit' });
  const navigate = useNavigate();
  const routine = useLiveQuery(() => getRoutine(routineId), [routineId]);
  const exercises = useLiveQuery(() => listExercises(), []);

  const [name, setName] = useState('');
  const [items, setItems] = useState<RoutineExercise[]>([]);
  const [picking, setPicking] = useState(false);

  // Hydrate local state once routine arrives. Rely on routine ID change to re-hydrate.
  useEffect(() => {
    if (!routine) return;
    setName(routine.name);
    setItems([...routine.exercises].sort((a, b) => a.order - b.order));
  }, [routine?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
  );

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = items.findIndex((i) => i.exerciseId === active.id);
    const newIdx = items.findIndex((i) => i.exerciseId === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    setItems((prev) =>
      arrayMove(prev, oldIdx, newIdx).map((i, idx) => ({ ...i, order: idx })),
    );
  };

  const updateItem = (
    exerciseId: string,
    patch: Partial<RoutineExercise>,
  ) => {
    setItems((prev) =>
      prev.map((i) =>
        i.exerciseId === exerciseId ? { ...i, ...patch } : i,
      ),
    );
  };

  const removeItem = (exerciseId: string) => {
    setItems((prev) =>
      prev
        .filter((i) => i.exerciseId !== exerciseId)
        .map((i, idx) => ({ ...i, order: idx })),
    );
  };

  const addExercises = (ids: string[]) => {
    setItems((prev) => {
      const existing = new Set(prev.map((i) => i.exerciseId));
      const additions = ids
        .filter((id) => !existing.has(id))
        .map<RoutineExercise>((exerciseId, i) => ({
          exerciseId,
          order: prev.length + i,
          targetSets: 3,
          repRangeMin: 8,
          repRangeMax: 12,
        }));
      return [...prev, ...additions];
    });
    setPicking(false);
  };

  const handleSave = async () => {
    if (!routine) return;
    await updateRoutine(routine.id, {
      name: name.trim() || routine.name,
      exercises: items.map((i, idx) => ({ ...i, order: idx })),
    });
    navigate({ to: '/routines/$routineId', params: { routineId: routine.id } });
  };

  if (!routine) return null;

  const exerciseMap = new Map((exercises ?? []).map((e) => [e.id, e]));

  return (
    <div>
      <ScreenHeader
        title="Edit routine"
        back={{ to: '/routines/$routineId', params: { routineId: routine.id } }}
        action={
          <Button size="sm" onClick={handleSave}>
            Save
          </Button>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        <label className="block">
          <span className="text-sm text-fg-muted">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 w-full rounded-xl bg-bg-row px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-accent"
          />
        </label>

        <h2 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wide text-fg-muted">
          Exercises
        </h2>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={items.map((i) => i.exerciseId)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="flex flex-col gap-3">
              {items.map((re) => (
                <SortableRow
                  key={re.exerciseId}
                  re={re}
                  exerciseName={exerciseMap.get(re.exerciseId)?.name}
                  onChange={(patch) => updateItem(re.exerciseId, patch)}
                  onRemove={() => removeItem(re.exerciseId)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>

        <Button
          variant="secondary"
          className="mt-4 w-full"
          size="lg"
          onClick={() => setPicking(true)}
        >
          + Add exercise
        </Button>
      </div>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={addExercises}
        excludeIds={items.map((i) => i.exerciseId)}
        allExercises={exercises ?? []}
      />
    </div>
  );
}

function SortableRow({
  re,
  exerciseName,
  onChange,
  onRemove,
}: {
  re: RoutineExercise;
  exerciseName: string | undefined;
  onChange: (patch: Partial<RoutineExercise>) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: re.exerciseId });

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
      }}
      className="card flex items-stretch gap-1 p-3"
    >
      <button
        {...attributes}
        {...listeners}
        className="tap-target flex w-8 shrink-0 cursor-grab items-center justify-center text-fg-subtle"
        aria-label="Reorder"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
          <circle cx="9" cy="6" r="1.5" />
          <circle cx="15" cy="6" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="9" cy="18" r="1.5" />
          <circle cx="15" cy="18" r="1.5" />
        </svg>
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate font-semibold">
            {exerciseName ?? 'Unknown'}
          </h3>
          <button
            onClick={onRemove}
            className="text-sm text-danger"
            aria-label="Remove"
          >
            Remove
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Field label="Sets">
            <Stepper
              value={re.targetSets}
              min={1}
              max={20}
              onChange={(v) => onChange({ targetSets: v })}
              ariaLabel="Sets"
            />
          </Field>
          <Field label="Min reps">
            <Stepper
              value={re.repRangeMin}
              min={0}
              max={50}
              onChange={(v) =>
                onChange({
                  repRangeMin: v,
                  repRangeMax: Math.max(v, re.repRangeMax),
                })
              }
              ariaLabel="Minimum reps"
            />
          </Field>
          <Field label="Max reps">
            <Stepper
              value={re.repRangeMax}
              min={0}
              max={50}
              onChange={(v) =>
                onChange({
                  repRangeMax: v,
                  repRangeMin: Math.min(v, re.repRangeMin),
                })
              }
              ariaLabel="Maximum reps"
            />
          </Field>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Field label="Rest (sec)">
            <Stepper
              value={re.restSeconds ?? 0}
              min={0}
              step={15}
              max={600}
              onChange={(v) => onChange({ restSeconds: v || undefined })}
              ariaLabel="Rest seconds"
            />
          </Field>
        </div>
      </div>
    </li>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wide text-fg-subtle">
        {label}
      </span>
      {children}
    </label>
  );
}

function ExercisePicker({
  open,
  onClose,
  onPick,
  excludeIds,
  allExercises,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ids: string[]) => void;
  excludeIds: string[];
  allExercises: { id: string; name: string }[];
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  const excludeSet = new Set(excludeIds);
  const filtered = allExercises.filter(
    (e) =>
      !excludeSet.has(e.id) &&
      e.name.toLowerCase().includes(query.toLowerCase()),
  );

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const ex = await createExercise({
      name: trimmed,
      defaultRestSeconds: 120,
    });
    setNewName('');
    setCreating(false);
    onPick([...selected, ex.id]);
    setSelected(new Set());
  };

  const handleAdd = () => {
    if (selected.size === 0) {
      onClose();
      return;
    }
    onPick([...selected]);
    setSelected(new Set());
    setQuery('');
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        onClose();
        setSelected(new Set());
        setQuery('');
      }}
      title="Add exercises"
    >
      <input
        autoFocus
        placeholder="Search…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-3 w-full rounded-xl bg-bg-row px-4 py-3 outline-none focus:ring-2 focus:ring-accent"
      />
      <div className="max-h-72 overflow-y-auto">
        <ul className="flex flex-col gap-1">
          {filtered.map((ex) => (
            <li key={ex.id}>
              <button
                onClick={() => toggle(ex.id)}
                className={`tap-target flex w-full items-center justify-between rounded-xl px-3 py-3 text-left ${
                  selected.has(ex.id) ? 'bg-accent/20' : 'bg-bg-row'
                }`}
              >
                <span>{ex.name}</span>
                {selected.has(ex.id) && (
                  <span className="text-accent">✓</span>
                )}
              </button>
            </li>
          ))}
        </ul>
        {filtered.length === 0 && !creating && (
          <p className="px-3 py-4 text-fg-muted">No matches.</p>
        )}
      </div>

      {creating ? (
        <div className="mt-3 flex gap-2">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Exercise name"
            className="flex-1 rounded-xl bg-bg-row px-4 py-3 outline-none focus:ring-2 focus:ring-accent"
          />
          <Button onClick={handleCreate}>Create</Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          className="mt-2 w-full"
          onClick={() => setCreating(true)}
        >
          + Create new exercise
        </Button>
      )}

      <Button onClick={handleAdd} size="lg" className="mt-4 w-full">
        {selected.size > 0 ? `Add ${selected.size}` : 'Done'}
      </Button>
    </Sheet>
  );
}
