// Display helpers. All weights are stored in kg; toDisplayWeight converts
// for the user's selected units. Round to 1 decimal so kg→lb conversions
// don't show absurd precision.

export type Units = 'kg' | 'lb';

export function toDisplayWeight(kg: number, units: Units): number {
  if (units === 'lb') return Math.round(kg * 2.20462 * 10) / 10;
  return Math.round(kg * 10) / 10;
}

export function fromDisplayWeight(value: number, units: Units): number {
  if (units === 'lb') return Math.round((value / 2.20462) * 100) / 100;
  return Math.round(value * 100) / 100;
}

export function formatWeight(kg: number, units: Units): string {
  const v = toDisplayWeight(kg, units);
  const trimmed = Number.isInteger(v) ? `${v}` : `${v.toFixed(1)}`;
  return `${trimmed}${units}`;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatRepRange(min: number, max: number): string {
  if (min === max) return `${min}`;
  return `${min}–${max}`;
}
