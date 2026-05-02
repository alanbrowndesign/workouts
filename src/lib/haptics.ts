// Soft wrapper around the Vibration API. iOS Safari ignores it, but the
// PWA runs on Android too and on non-Apple iPads via Safari fallbacks.

export function tapHaptic(): void {
  if (typeof navigator === 'undefined') return;
  if ('vibrate' in navigator) navigator.vibrate(10);
}

export function successHaptic(): void {
  if (typeof navigator === 'undefined') return;
  if ('vibrate' in navigator) navigator.vibrate([10, 30, 10]);
}

export function alertHaptic(): void {
  if (typeof navigator === 'undefined') return;
  if ('vibrate' in navigator) navigator.vibrate([60, 60, 60]);
}
