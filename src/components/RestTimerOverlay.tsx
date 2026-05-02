import { useEffect, useRef, useState } from 'react';
import { useRestTimer, selectRemaining } from '@/stores/restTimer';
import { alertHaptic, tapHaptic } from '@/lib/haptics';
import { formatDuration } from '@/lib/format';

// Slide-up bottom sheet that auto-shows when the timer is started. Tapping
// it dismisses early; tap-and-hold extends 30s; swipe-down collapses to a
// pill at the screen edge that the user can tap to expand again.
export function RestTimerOverlay() {
  const startedAt = useRestTimer((s) => s.startedAt);
  const durationSeconds = useRestTimer((s) => s.durationSeconds);
  const collapsed = useRestTimer((s) => s.collapsed);
  const dismiss = useRestTimer((s) => s.dismiss);
  const extend = useRestTimer((s) => s.extend);
  const collapse = useRestTimer((s) => s.collapse);
  const expand = useRestTimer((s) => s.expand);

  const [now, setNow] = useState(() => Date.now());
  const firedRef = useRef(false);

  // 100ms tick is enough for visual smoothness without burning battery.
  useEffect(() => {
    if (!startedAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const remaining = selectRemaining(
    { startedAt, durationSeconds, exerciseId: null, collapsed: false } as never,
    now,
  );

  // Fire alert + haptic at the end. Use a ref so it only fires once per cycle.
  useEffect(() => {
    if (!startedAt) {
      firedRef.current = false;
      return;
    }
    if (remaining <= 0 && !firedRef.current) {
      firedRef.current = true;
      alertHaptic();
      // Audible cue: a short beep via WebAudio.
      try {
        const Ctx =
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext ?? window.AudioContext;
        const ctx = new Ctx();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = 660;
        o.connect(g);
        g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
        o.start();
        o.stop(ctx.currentTime + 0.6);
      } catch {
        // ignore audio failures (e.g., autoplay policy on iOS without prior gesture)
      }
    }
  }, [remaining, startedAt]);

  if (!startedAt) return null;

  const total = durationSeconds || 1;
  const elapsedFraction = Math.min(1, (total - remaining) / total);
  const overrun = remaining === 0;

  if (collapsed) {
    return (
      <button
        onClick={() => {
          tapHaptic();
          expand();
        }}
        className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full bg-bg-elevated px-4 py-2 text-sm font-semibold tabular-nums shadow-lg ring-1 ring-border"
      >
        <span
          className={`inline-block h-2 w-2 rounded-full ${overrun ? 'bg-warning' : 'bg-accent'} animate-pulse`}
        />
        {formatDuration(remaining)}
      </button>
    );
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-3xl animate-slide-up px-4 pb-20"
      style={{ paddingBottom: 'calc(5rem + env(safe-area-inset-bottom))' }}
    >
      <div className="card relative flex items-center gap-4 p-4 shadow-2xl ring-1 ring-border">
        <ProgressRing fraction={elapsedFraction} overrun={overrun}>
          <div className="text-2xl font-bold tabular-nums">
            {formatDuration(remaining)}
          </div>
        </ProgressRing>

        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-fg-muted">
            {overrun ? 'Resting (overrun)' : 'Resting'}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              onClick={() => extend(30)}
              className="tap-target rounded-full bg-bg-row px-3 text-sm font-semibold active:bg-bg-elevated"
            >
              +30s
            </button>
            <button
              onClick={collapse}
              className="tap-target rounded-full bg-bg-row px-3 text-sm font-semibold active:bg-bg-elevated"
            >
              Collapse
            </button>
            <button
              onClick={dismiss}
              className="tap-target rounded-full bg-accent px-3 text-sm font-semibold text-white active:bg-accent-hover"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProgressRing({
  fraction,
  overrun,
  children,
}: {
  fraction: number;
  overrun: boolean;
  children: React.ReactNode;
}) {
  const size = 84;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - fraction);
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label="Rest timer"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#2c2c2e"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={overrun ? '#ff9f0a' : '#0a84ff'}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 100ms linear' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}
