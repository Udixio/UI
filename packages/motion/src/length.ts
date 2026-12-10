import { motionManifestBase } from './manifest-contract.js';

/** The forms of a length string, built on first use from the units of the contract: the module does nothing at its top level. */
type LengthForms = { readonly length: RegExp; readonly zero: RegExp };
let forms: LengthForms | undefined;

function lengthForms(): LengthForms {
  if (forms === undefined) {
    const units = `(${motionManifestBase.constraints.lengthUnits.join('|')})`;
    forms = {
      length: new RegExp(
        `^([+-]?(?:[0-9]+[.]?[0-9]*|[.][0-9]+)(?:[eE][+-]?[0-9]+)?)${units}$`,
      ),
      zero: new RegExp(`^[+-]?0+(?:[.]0+)?${units}$`),
    };
  }
  return forms;
}

/** A length of a frame's x or y: a number is in px, a string is taken as written. The one rule of every writer of a frame. */
export const lengthOf = (value: string | number): string =>
  typeof value === 'number' ? `${value}px` : value;

/**
 * The number of a length string: a number and one of the units of the contract, the number finite. Any other string is no
 * length (a calc(), a unit outside the list), and neither is a number too large for a finite value, such as 1e999px.
 * @param value - The string to read.
 * @returns The number, or undefined when the string is not a length.
 */
export function lengthNumberOf(value: string): number | undefined {
  const match = lengthForms().length.exec(value);
  if (match === null) return undefined;
  const number = Number(match[1]);
  return Number.isFinite(number) ? number : undefined;
}

/** Whether a length is zero, so that its visual field rests: the number 0, or a zero with one of the units of the contract. */
export function isZeroLength(value: string | number): boolean {
  return (
    value === 0 || (typeof value === 'string' && lengthForms().zero.test(value))
  );
}
