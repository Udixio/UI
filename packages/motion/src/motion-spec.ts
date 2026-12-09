import type { ManifestSpringRef, ManifestReduced } from './manifest.js';

/** Reference to a product-wide Material 3 spring token. */
export type SpringRef = ManifestSpringRef;
/** Visual result used when reduced motion is requested. */
export type ReducedRender = ManifestReduced;

/**
 * The fields that a motion spec does not take. A spec that carries one is refused with that field's path, and its trigger is written
 * where it belongs: on the element, or in the attachment (spec §3.1).
 */
export const REMOVED_FIELDS = [
  'verb',
  'interrupt',
  'stagger',
  'origin',
  'split',
  'exit',
  'shared',
  'repeat',
  'axis',
  'range',
  'pause',
  'reason',
] as const;

/** A field that a motion spec does not take. */
export type RemovedField = (typeof REMOVED_FIELDS)[number];

/** The path of a field that a motion spec does not take, as the validator names it: `/spec/verb`. */
export type RemovedFieldPath = `/spec/${RemovedField}`;
