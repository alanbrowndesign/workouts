import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// jsdom doesn't implement window.scrollTo and fires a noisy console.error.
// Stub it so tests that assert "no console errors" don't trip on it.
if (typeof window !== 'undefined') {
  window.scrollTo = () => {};
  Element.prototype.scrollTo = () => {};
}
