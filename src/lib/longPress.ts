// Long-press hook that works for both touch and mouse, with a small move
// threshold so a press that turns into a scroll is cancelled.

import { useEffect, useRef } from 'react';

type Options = {
  thresholdMs?: number;
  moveTolerancePx?: number;
};

export function useLongPress(
  callback: () => void,
  { thresholdMs = 400, moveTolerancePx = 10 }: Options = {},
) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cb = useRef(callback);
  cb.current = callback;

  const cancel = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    start.current = null;
  };

  useEffect(() => () => cancel(), []);

  return {
    onPointerDown: (e: React.PointerEvent) => {
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        cb.current();
        timer.current = null;
      }, thresholdMs);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!start.current || timer.current === null) return;
      const dx = Math.abs(e.clientX - start.current.x);
      const dy = Math.abs(e.clientY - start.current.y);
      if (dx > moveTolerancePx || dy > moveTolerancePx) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
  };
}

// A helper for repeat-firing buttons (steppers). Initial delay 300ms,
// subsequent fires every 100ms.
export function useRepeatPress(
  callback: () => void,
  { initialDelay = 300, interval = 100 } = {},
) {
  const timeout = useRef<number | null>(null);
  const ticker = useRef<number | null>(null);
  const cb = useRef(callback);
  cb.current = callback;

  const stop = () => {
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    if (ticker.current !== null) window.clearInterval(ticker.current);
    timeout.current = null;
    ticker.current = null;
  };

  useEffect(() => () => stop(), []);

  return {
    onPointerDown: () => {
      timeout.current = window.setTimeout(() => {
        cb.current();
        ticker.current = window.setInterval(() => cb.current(), interval);
      }, initialDelay);
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
  };
}
