// Rest timer state. We persist start time + duration to sessionStorage so
// the timer survives a tab refresh. Once the duration is exceeded it stays
// visible (briefly) so the user can see they overran.

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type RestTimerState = {
  startedAt: number | null;
  durationSeconds: number;
  exerciseId: string | null;
  collapsed: boolean;
  start: (durationSeconds: number, exerciseId: string) => void;
  extend: (seconds: number) => void;
  dismiss: () => void;
  collapse: () => void;
  expand: () => void;
};

export const useRestTimer = create<RestTimerState>()(
  persist(
    (set, get) => ({
      startedAt: null,
      durationSeconds: 0,
      exerciseId: null,
      collapsed: false,
      start: (durationSeconds, exerciseId) =>
        set({
          startedAt: Date.now(),
          durationSeconds,
          exerciseId,
          collapsed: false,
        }),
      extend: (seconds) =>
        set({ durationSeconds: get().durationSeconds + seconds }),
      dismiss: () =>
        set({
          startedAt: null,
          durationSeconds: 0,
          exerciseId: null,
          collapsed: false,
        }),
      collapse: () => set({ collapsed: true }),
      expand: () => set({ collapsed: false }),
    }),
    {
      name: 'workouts.rest-timer',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);

export function selectRemaining(s: RestTimerState, nowMs: number): number {
  if (!s.startedAt) return 0;
  const elapsed = (nowMs - s.startedAt) / 1000;
  return Math.max(0, s.durationSeconds - elapsed);
}
