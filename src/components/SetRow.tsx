import { useRef, useState } from 'react';
import type { WorkoutSet } from '@/db/types';
import { Stepper } from '@/components/Stepper';
import { tapHaptic } from '@/lib/haptics';
import { toDisplayWeight, fromDisplayWeight } from '@/lib/format';

type Props = {
  set: WorkoutSet;
  units: 'kg' | 'lb';
  repRangeMin?: number;
  repRangeMax?: number;
  isPR: boolean;
  onLog: (weight: number, reps: number) => void;
  onUnlog: () => void;
  onWeightChange: (weight: number) => void;
  onRepsChange: (reps: number) => void;
};

const SWIPE_THRESHOLD = 80;
const SWIPE_REVEAL = 60;

// One row per set. Tap the log button (right side) to record the set.
// Swipe-right on a pending row also logs it; swipe-left on a logged row
// unlogs it. We keep the gesture state in refs so React renders stay cheap.
export function SetRow({
  set,
  units,
  repRangeMin,
  repRangeMax,
  isPR,
  onLog,
  onUnlog,
  onWeightChange,
  onRepsChange,
}: Props) {
  const [offset, setOffset] = useState(0);
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const direction = useRef<'h' | 'v' | null>(null);

  const outOfRange =
    set.isCompleted &&
    repRangeMin != null &&
    repRangeMax != null &&
    (set.reps < repRangeMin || set.reps > repRangeMax);

  const handleTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    direction.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startX.current === null || startY.current === null) return;
    const dx = e.touches[0].clientX - startX.current;
    const dy = e.touches[0].clientY - startY.current;
    if (direction.current === null) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        direction.current = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      }
    }
    if (direction.current !== 'h') return;
    // Pending: only allow right swipe. Logged: only allow left.
    if (set.isCompleted && dx > 0) return;
    if (!set.isCompleted && dx < 0) return;
    setOffset(Math.max(-120, Math.min(120, dx)));
  };

  const handleTouchEnd = () => {
    if (direction.current === 'h') {
      if (!set.isCompleted && offset > SWIPE_THRESHOLD) {
        onLog(set.weight, set.reps);
      } else if (set.isCompleted && offset < -SWIPE_THRESHOLD) {
        onUnlog();
      }
    }
    setOffset(0);
    startX.current = null;
    startY.current = null;
    direction.current = null;
  };

  const displayWeight = toDisplayWeight(set.weight, units);

  return (
    <li className="relative overflow-hidden rounded-xl">
      {/* Swipe indicators */}
      {!set.isCompleted && offset > 0 && (
        <div
          className="absolute inset-y-0 left-0 flex items-center bg-success px-4 text-sm font-semibold text-black"
          style={{ width: Math.min(offset, SWIPE_REVEAL) }}
        >
          {offset >= SWIPE_THRESHOLD ? 'Log ✓' : ''}
        </div>
      )}
      {set.isCompleted && offset < 0 && (
        <div
          className="absolute inset-y-0 right-0 flex items-center justify-end bg-warning px-4 text-sm font-semibold text-black"
          style={{ width: Math.min(-offset, SWIPE_REVEAL) }}
        >
          {offset <= -SWIPE_THRESHOLD ? 'Undo' : ''}
        </div>
      )}

      <div
        className={`relative flex items-center gap-2 p-2 ${
          set.isCompleted
            ? isPR
              ? 'bg-pr/15'
              : outOfRange
                ? 'bg-warning/10'
                : 'bg-success/10'
            : 'bg-bg-row'
        }`}
        style={{ transform: `translateX(${offset}px)`, transition: offset === 0 ? 'transform 200ms' : 'none' }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="flex w-9 shrink-0 items-center justify-center text-sm font-semibold text-fg-muted">
          {set.setNumber}
          {isPR && <span className="ml-1 text-pr">★</span>}
        </div>

        <div className="flex-1">
          <Stepper
            value={displayWeight}
            step={units === 'kg' ? 1 : 2.5}
            precision={1}
            min={0}
            unit={units}
            onChange={(v) => onWeightChange(fromDisplayWeight(v, units))}
            ariaLabel="Weight"
          />
        </div>
        <div className="flex-1">
          <Stepper
            value={set.reps}
            step={1}
            min={0}
            max={100}
            unit="reps"
            onChange={onRepsChange}
            ariaLabel="Reps"
          />
        </div>

        <button
          onClick={() => {
            tapHaptic();
            if (set.isCompleted) onUnlog();
            else onLog(set.weight, set.reps);
          }}
          className={`tap-target-lg flex w-14 shrink-0 items-center justify-center rounded-xl text-2xl font-bold ${
            set.isCompleted
              ? 'bg-success/30 text-success'
              : 'bg-accent text-white'
          }`}
          aria-label={set.isCompleted ? 'Mark pending' : 'Log set'}
        >
          {set.isCompleted ? '✓' : '＋'}
        </button>
      </div>
    </li>
  );
}
