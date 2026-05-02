import { useState } from 'react';
import { useRepeatPress } from '@/lib/longPress';
import { tapHaptic } from '@/lib/haptics';

type Props = {
  value: number;
  step?: number;
  min?: number;
  max?: number;
  precision?: number;
  unit?: string;
  onChange: (next: number) => void;
  ariaLabel?: string;
};

// A stepper that supports tap, repeat-fire on long-press, and direct edit.
// Repeat-fire kicks in after 300ms then ticks every 100ms.
export function Stepper({
  value,
  step = 1,
  min = 0,
  max,
  precision = 0,
  unit,
  onChange,
  ariaLabel,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const clamp = (n: number) => {
    let v = n;
    if (Number.isNaN(v)) return value;
    if (typeof min === 'number') v = Math.max(min, v);
    if (typeof max === 'number') v = Math.min(max, v);
    const factor = 10 ** precision;
    return Math.round(v * factor) / factor;
  };

  const inc = () => {
    tapHaptic();
    onChange(clamp(value + step));
  };
  const dec = () => {
    tapHaptic();
    onChange(clamp(value - step));
  };

  const incBindings = useRepeatPress(inc);
  const decBindings = useRepeatPress(dec);

  return (
    <div
      className="flex h-12 items-stretch overflow-hidden rounded-xl bg-bg-row"
      aria-label={ariaLabel}
    >
      <button
        type="button"
        onClick={dec}
        {...decBindings}
        className="tap-target flex w-12 items-center justify-center text-xl text-accent active:bg-bg-elevated"
        aria-label="Decrease"
      >
        −
      </button>
      {editing ? (
        <input
          autoFocus
          value={draft}
          inputMode="decimal"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const next = clamp(parseFloat(draft));
            onChange(next);
            setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const next = clamp(parseFloat(draft));
              onChange(next);
              setEditing(false);
            }
          }}
          className="w-20 bg-transparent text-center text-lg font-semibold outline-none"
        />
      ) : (
        <button
          type="button"
          className="flex flex-1 items-center justify-center gap-1 text-lg font-semibold tabular-nums"
          onClick={() => {
            setDraft(`${value}`);
            setEditing(true);
          }}
        >
          <span>
            {precision > 0 ? value.toFixed(precision) : value}
          </span>
          {unit && (
            <span className="text-sm font-normal text-fg-muted">{unit}</span>
          )}
        </button>
      )}
      <button
        type="button"
        onClick={inc}
        {...incBindings}
        className="tap-target flex w-12 items-center justify-center text-xl text-accent active:bg-bg-elevated"
        aria-label="Increase"
      >
        +
      </button>
    </div>
  );
}
