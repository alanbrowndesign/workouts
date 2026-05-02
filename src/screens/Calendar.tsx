import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ScreenHeader } from '@/components/ScreenHeader';
import { listWorkouts } from '@/db/repo';

export function Calendar() {
  const workouts = useLiveQuery(() => listWorkouts(), []);
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState<Date | null>(new Date());

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    const arr: Date[] = [];
    for (let d = start; d <= end; d = new Date(d.getTime() + 24 * 3600 * 1000)) {
      arr.push(d);
    }
    return arr;
  }, [cursor]);

  const workoutsByDay = useMemo(() => {
    const map = new Map<string, typeof workouts>();
    for (const w of workouts ?? []) {
      const key = format(parseISO(w.startedAt), 'yyyy-MM-dd');
      const arr = map.get(key) ?? [];
      arr.push(w);
      map.set(key, arr);
    }
    return map;
  }, [workouts]);

  const selectedWorkouts = selected
    ? workoutsByDay.get(format(selected, 'yyyy-MM-dd')) ?? []
    : [];

  return (
    <div>
      <ScreenHeader
        title="Calendar"
        subtitle={format(cursor, 'MMMM yyyy')}
        action={
          <div className="flex items-center gap-1">
            <button
              className="tap-target rounded-lg px-3 text-accent"
              onClick={() => setCursor((c) => addMonths(c, -1))}
              aria-label="Previous month"
            >
              ‹
            </button>
            <button
              className="tap-target rounded-lg px-3 text-accent"
              onClick={() => setCursor((c) => addMonths(c, 1))}
              aria-label="Next month"
            >
              ›
            </button>
          </div>
        }
      />

      <div className="mx-auto max-w-3xl px-4 py-4">
        <div className="mb-2 grid grid-cols-7 text-center text-xs uppercase tracking-wide text-fg-subtle">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const has = workoutsByDay.has(key);
            const inMonth = isSameMonth(day, cursor);
            const isSelected = selected ? isSameDay(day, selected) : false;
            const isToday = isSameDay(day, new Date());
            return (
              <button
                key={key}
                onClick={() => setSelected(day)}
                className={`tap-target relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm ${
                  isSelected
                    ? 'bg-accent text-white'
                    : has
                      ? 'bg-bg-row'
                      : 'bg-transparent'
                } ${inMonth ? '' : 'opacity-30'}`}
              >
                <span
                  className={`tabular-nums ${isToday && !isSelected ? 'font-bold text-accent' : ''}`}
                >
                  {format(day, 'd')}
                </span>
                {has && (
                  <span
                    className={`mt-0.5 h-1 w-1 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-accent'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <h2 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wide text-fg-muted">
          {selected ? format(selected, 'EEEE, d MMM') : 'Workouts'}
        </h2>

        {selectedWorkouts.length === 0 ? (
          <p className="text-fg-muted">No workouts on this day.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {selectedWorkouts.map((w) => (
              <li key={w.id}>
                <Link
                  to="/workouts/$workoutId"
                  params={{ workoutId: w.id }}
                  className="row block p-4 active:bg-bg-elevated"
                >
                  <h3 className="font-semibold">{w.name}</h3>
                  <p className="text-sm text-fg-muted">
                    {format(parseISO(w.startedAt), 'p')}
                    {w.completedAt && (
                      <>
                        {' – '}
                        {format(parseISO(w.completedAt), 'p')}
                      </>
                    )}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
