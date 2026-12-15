// jsdom has no Element.getAnimations. Angular 21 reads that method once, as @angular/core loads, and runs an animate.leave listener only
// when it exists. The stub comes before the imports below, which load @angular/core, so that a removed element leaves through the real
// Angular leave. It reports no running animation: the exit is the core's, which settles at once in jsdom.
if (
  typeof Element !== 'undefined' &&
  typeof Element.prototype.getAnimations !== 'function'
) {
  Element.prototype.getAnimations = () => [];
}

import { setupZoneTestEnv } from 'jest-preset-angular/setup-env/zone';

setupZoneTestEnv({
  errorOnUnknownElements: true,
  errorOnUnknownProperties: true,
});

// jsdom does not declare a global `CSS` object (unlike every real browser),
// and code that feature-detects `CSS.supports` / `CSS.registerProperty` (the
// state layer registers its ripple property) reads the bare `CSS` identifier:
// an undeclared global throws a ReferenceError on read. An empty stub makes
// that detection see "not supported", as an old browser would.
if (typeof (globalThis as { CSS?: unknown }).CSS === 'undefined') {
  (globalThis as { CSS?: unknown }).CSS = {};
}

// `@udixio/motion` reads its development-checks flag as a free identifier, which a bundler replaces at build time; the
// Jest run loads the package unbundled, so the flag is defined here with the same test the default build uses.
(globalThis as { __MOTION_CHECKS__?: boolean }).__MOTION_CHECKS__ ??=
  typeof process === 'object' && process.env['NODE_ENV'] !== 'production';

// jsdom has no ResizeObserver, which the anchor positioner's fallback
// controller instantiates as soon as it mounts. Any component composing a
// Tooltip now drags that in -- a compact Fab does, so a suite that merely
// renders one would otherwise log a ReferenceError from an afterRender hook.
// Individual specs used to stub it one by one; doing it here covers every
// suite and keeps the stub identical across them.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??=
  NoopResizeObserver;
