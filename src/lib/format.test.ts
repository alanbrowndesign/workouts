import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatRepRange,
  formatWeight,
  fromDisplayWeight,
  toDisplayWeight,
} from './format';

describe('weight conversion', () => {
  it('round-trips kg through display in kg', () => {
    expect(toDisplayWeight(100, 'kg')).toBe(100);
    expect(fromDisplayWeight(100, 'kg')).toBe(100);
  });
  it('converts kg to lb for display', () => {
    expect(toDisplayWeight(100, 'lb')).toBeCloseTo(220.5, 1);
  });
  it('converts lb back to kg', () => {
    expect(fromDisplayWeight(220.5, 'lb')).toBeCloseTo(100, 0);
  });
});

describe('formatWeight', () => {
  it('drops trailing decimal when whole number', () => {
    expect(formatWeight(100, 'kg')).toBe('100kg');
  });
  it('shows one decimal for fractional', () => {
    expect(formatWeight(102.5, 'kg')).toBe('102.5kg');
  });
});

describe('formatDuration', () => {
  it('formats seconds to m:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(120.4)).toBe('2:00');
  });
  it('clamps negatives to 0', () => {
    expect(formatDuration(-5)).toBe('0:00');
  });
});

describe('formatRepRange', () => {
  it('shows single value when min === max', () => {
    expect(formatRepRange(5, 5)).toBe('5');
  });
  it('shows range otherwise', () => {
    expect(formatRepRange(8, 12)).toBe('8–12');
  });
});
