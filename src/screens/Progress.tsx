import { useMemo } from 'react';
import { Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  endOfWeek,
  format,
  parseISO,
  startOfWeek,
  subWeeks,
} from 'date-fns';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { ScreenHeader } from '@/components/ScreenHeader';
import {
  getSetsForExercise,
  listExercises,
  listWorkouts,
} from '@/db/repo';
import { db } from '@/db/db';
import { computeExercisePRs, estimatedOneRepMax } from '@/db/derived';
import { formatWeight } from '@/lib/format';
import type { WorkoutSet } from '@/db/types';

export function Progress() {
  const workouts = useLiveQuery(() => listWorkouts(), []);
  const exercises = useLiveQuery(() => listExercises(), []);
  // Read all completed sets directly here for the dashboard rollups.
  const allSets = useLiveQuery(
    () => db.workoutSets.filter((s) => s.isCompleted).toArray(),
    [],
  );

  const stats = useMemo(() => {
    if (!workouts || !allSets)
      return null;
    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const lastWeekStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    const lastWeekEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });

    const inRange = (iso: string, a: Date, b: Date) => {
      const t = parseISO(iso).getTime();
      return t >= a.getTime() && t <= b.getTime();
    };

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const workoutsThisWeek = workouts.filter((w) =>
      inRange(w.startedAt, weekStart, weekEnd),
    ).length;
    const workoutsThisMonth = workouts.filter(
      (w) => parseISO(w.startedAt).getTime() >= monthStart.getTime(),
    ).length;

    const volumeThisWeek = allSets
      .filter((s) => s.completedAt && inRange(s.completedAt, weekStart, weekEnd))
      .reduce((sum, s) => sum + s.weight * s.reps, 0);
    const volumeLastWeek = allSets
      .filter(
        (s) => s.completedAt && inRange(s.completedAt, lastWeekStart, lastWeekEnd),
      )
      .reduce((sum, s) => sum + s.weight * s.reps, 0);

    // Build a sparkline of volume per week for the last 8 weeks.
    const weekly: { label: string; volume: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const ws = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      const we = endOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      const v = allSets
        .filter((s) => s.completedAt && inRange(s.completedAt, ws, we))
        .reduce((sum, s) => sum + s.weight * s.reps, 0);
      weekly.push({ label: format(ws, 'd MMM'), volume: Math.round(v) });
    }

    return {
      workoutsThisWeek,
      workoutsThisMonth,
      volumeThisWeek,
      volumeLastWeek,
      weekly,
    };
  }, [workouts, allSets]);

  return (
    <div>
      <ScreenHeader title="Progress" />
      <div className="mx-auto max-w-3xl px-4 py-4">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="This week" value={`${stats?.workoutsThisWeek ?? 0}`} sub="workouts" />
          <Stat label="This month" value={`${stats?.workoutsThisMonth ?? 0}`} sub="workouts" />
        </div>

        <div className="mt-6 card p-4">
          <h2 className="mb-2 font-semibold">Volume by week</h2>
          {stats && stats.weekly.some((w) => w.volume > 0) ? (
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.weekly} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <XAxis dataKey="label" stroke="#98989f" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{ background: '#1c1c1e', border: '1px solid #2c2c2e', borderRadius: 8 }}
                    labelStyle={{ color: '#f5f5f7' }}
                  />
                  <Bar dataKey="volume" fill="#0a84ff" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-4 text-center text-fg-muted">No data yet.</p>
          )}
        </div>

        <RecentPRs exercises={exercises ?? []} />
      </div>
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
    <div className="card p-4">
      <div className="text-xs uppercase tracking-wide text-fg-subtle">
        {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-fg-muted">{sub}</div>}
    </div>
  );
}

function RecentPRs({
  exercises,
}: {
  exercises: { id: string; name: string }[];
}) {
  // Pull every exercise's set history and find the top-3 PRs by est. 1RM
  // achieved in the last 30 days. Computed on read; cheap for hundreds of
  // sets, more than enough for v1.
  const data = useLiveQuery(async () => {
    if (exercises.length === 0) return [];
    const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const out: {
      exerciseId: string;
      exerciseName: string;
      set: WorkoutSet;
      oneRm: number;
    }[] = [];
    for (const e of exercises) {
      const sets = await getSetsForExercise(e.id);
      const prs = computeExercisePRs(sets);
      if (!prs.bestEstimatedOneRm) continue;
      const set = sets.find((s) => s.id === prs.bestEstimatedOneRm!.setId);
      if (!set?.completedAt) continue;
      if (parseISO(set.completedAt) < cutoff) continue;
      out.push({
        exerciseId: e.id,
        exerciseName: e.name,
        set,
        oneRm: estimatedOneRepMax(set.weight, set.reps),
      });
    }
    return out
      .sort((a, b) => b.oneRm - a.oneRm)
      .slice(0, 5);
  }, [exercises.map((e) => e.id).join(',')]);

  if (!data || data.length === 0) {
    return (
      <div className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-fg-muted">
          Recent PRs
        </h2>
        <p className="text-fg-muted">No PRs in the last 30 days.</p>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-fg-muted">
        Recent PRs
      </h2>
      <ul className="flex flex-col gap-2">
        {data.map((r) => (
          <li key={r.set.id}>
            <Link
              to="/exercises/$exerciseId"
              params={{ exerciseId: r.exerciseId }}
              className="row flex items-center justify-between p-3 active:bg-bg-elevated"
            >
              <div>
                <div className="font-semibold">{r.exerciseName}</div>
                <div className="text-xs text-fg-muted">
                  {r.set.completedAt && format(parseISO(r.set.completedAt), 'd MMM')}
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div className="font-semibold">
                  {formatWeight(r.set.weight, 'kg')} × {r.set.reps}
                </div>
                <div className="text-xs text-fg-muted">
                  est. {formatWeight(r.oneRm, 'kg')}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
