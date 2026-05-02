import { lazy, Suspense } from 'react';
import {
  Outlet,
  RootRoute,
  Route,
  redirect,
} from '@tanstack/react-router';
import { TabBar } from '@/components/TabBar';
import { RoutinesIndex } from '@/screens/RoutinesIndex';
import { RoutineDetail } from '@/screens/RoutineDetail';
import { RoutineEdit } from '@/screens/RoutineEdit';
import { Logger } from '@/screens/Logger';
import { Calendar } from '@/screens/Calendar';
import { WorkoutDetail } from '@/screens/WorkoutDetail';
import { ExercisesIndex } from '@/screens/ExercisesIndex';
import { Settings } from '@/screens/Settings';
import { RestTimerOverlay } from '@/components/RestTimerOverlay';

// Heavy charting screens are lazy-loaded so the initial bundle stays light.
const ExerciseDetail = lazy(() =>
  import('@/screens/ExerciseDetail').then((m) => ({ default: m.ExerciseDetail })),
);
const Progress = lazy(() =>
  import('@/screens/Progress').then((m) => ({ default: m.Progress })),
);

function LazyFallback() {
  return <div className="px-6 py-10 text-center text-fg-muted">Loading…</div>;
}

function RootLayout() {
  return (
    <div className="flex h-full flex-col">
      <main className="flex-1 overflow-y-auto pb-24">
        <Outlet />
      </main>
      <TabBar />
      <RestTimerOverlay />
    </div>
  );
}

const rootRoute = new RootRoute({ component: RootLayout });

const indexRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/routines' });
  },
});

const routinesRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/routines',
  component: RoutinesIndex,
});

const routineDetailRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/routines/$routineId',
  component: RoutineDetail,
});

const routineEditRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/routines/$routineId/edit',
  component: RoutineEdit,
});

const loggerRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/workouts/$workoutId/log',
  component: Logger,
});

const calendarRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/calendar',
  component: Calendar,
});

const workoutDetailRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/workouts/$workoutId',
  component: WorkoutDetail,
});

const exercisesRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/exercises',
  component: ExercisesIndex,
});

const exerciseDetailRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/exercises/$exerciseId',
  component: () => (
    <Suspense fallback={<LazyFallback />}>
      <ExerciseDetail />
    </Suspense>
  ),
});

const progressRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/progress',
  component: () => (
    <Suspense fallback={<LazyFallback />}>
      <Progress />
    </Suspense>
  ),
});

const settingsRoute = new Route({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: Settings,
});

export const routeTree = rootRoute.addChildren([
  indexRoute,
  routinesRoute,
  routineDetailRoute,
  routineEditRoute,
  loggerRoute,
  calendarRoute,
  workoutDetailRoute,
  exercisesRoute,
  exerciseDetailRoute,
  progressRoute,
  settingsRoute,
]);
