import { motionManifestBase } from './manifest-contract.js';

/** The zero form of a length string, built on first use from the units of the contract: the module does nothing at its top level. */
let zeroForm: RegExp | undefined;

function zeroLength(): RegExp {
  if (zeroForm === undefined) {
    const units = `(${motionManifestBase.domains.lengthUnits.join('|')})`;
    zeroForm = new RegExp(`^[+-]?0+(?:[.]0+)?${units}$`);
  }
  return zeroForm;
}

/** A length of a frame's x or y: a number is in px, a string is taken as written. The one rule of every writer of a frame. */
export const lengthOf = (value: string | number): string =>
  typeof value === 'number' ? `${value}px` : value;

/** Whether a length is zero, so that its visual field rests: the number 0, or a zero with one of the units of the contract. */
export function isZeroLength(value: string | number): boolean {
  return value === 0 || (typeof value === 'string' && zeroLength().test(value));
}
