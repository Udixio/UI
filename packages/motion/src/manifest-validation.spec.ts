import { describe, expect, it } from 'vitest';
import {
  lengthIssueOf,
  timingIssues,
  validateMotionDocument,
} from './manifest-validation.js';

/** A document with one frame, and the spec fields the test sets. */
const docWith = (spec: Record<string, unknown>) => ({
  version: 2,
  spec: { keyframes: [{ opacity: 1 }], ...spec },
});

/** The issues of a document as pairs of path and code, empty when it is valid. */
const issues = (input: unknown) => {
  const result = validateMotionDocument(input);
  return result.valid
    ? []
    : result.errors.map(({ path, code }) => [path, code]);
};

describe('the frames of a document, branch by branch', () => {
  it('refuses scale with scaleX or scaleY on one frame, and takes each of them alone', () => {
    expect(issues(docWith({ keyframes: [{ scale: 1, scaleX: 2 }] }))).toEqual([
      ['/spec/keyframes/0', 'conflict'],
    ]);
    expect(issues(docWith({ keyframes: [{ scale: 1, scaleY: 2 }] }))).toEqual([
      ['/spec/keyframes/0', 'conflict'],
    ]);
    expect(issues(docWith({ keyframes: [{ scaleX: 1, scaleY: 2 }] }))).toEqual(
      [],
    );
  });

  it('takes an offset from 0 to 1 as a number, and refuses the rest', () => {
    expect(
      issues(
        docWith({
          keyframes: [
            { offset: 0, opacity: 1 },
            { offset: 1, opacity: 0 },
          ],
        }),
      ),
    ).toEqual([]);
    expect(
      issues(docWith({ keyframes: [{ offset: 1.5, opacity: 1 }] })),
    ).toEqual([['/spec/keyframes/0/offset', 'invalid_value']]);
    expect(
      issues(docWith({ keyframes: [{ offset: -0.1, opacity: 1 }] })),
    ).toEqual([['/spec/keyframes/0/offset', 'invalid_value']]);
    expect(
      issues(docWith({ keyframes: [{ offset: '0.5', opacity: 1 }] })),
    ).toEqual([['/spec/keyframes/0/offset', 'type']]);
  });

  it('takes a fraction from 0 to 1 for draw and along, and refuses the rest', () => {
    expect(issues(docWith({ keyframes: [{ draw: 0.5 }] }))).toEqual([]);
    expect(issues(docWith({ keyframes: [{ along: 1 }] }))).toEqual([]);
    expect(issues(docWith({ keyframes: [{ draw: 1.5 }] }))).toEqual([
      ['/spec/keyframes/0/draw', 'invalid_value'],
    ]);
    expect(issues(docWith({ keyframes: [{ along: -1 }] }))).toEqual([
      ['/spec/keyframes/0/along', 'invalid_value'],
    ]);
    expect(issues(docWith({ keyframes: [{ draw: '0.5' }] }))).toEqual([
      ['/spec/keyframes/0/draw', 'type'],
    ]);
  });

  it('takes a number or a string for a frame value, and refuses any other type', () => {
    expect(issues(docWith({ keyframes: [{ opacity: 0.5 }] }))).toEqual([]);
    expect(issues(docWith({ keyframes: [{ color: 'red' }] }))).toEqual([]);
    expect(issues(docWith({ keyframes: [{ opacity: true }] }))).toEqual([
      ['/spec/keyframes/0/opacity', 'type'],
    ]);
    expect(issues(docWith({ keyframes: [{ opacity: null }] }))).toEqual([
      ['/spec/keyframes/0/opacity', 'type'],
    ]);
  });

  it('refuses a number that is not finite, in a frame value and in a length', () => {
    expect(issues(docWith({ keyframes: [{ opacity: Infinity }] }))).toEqual([
      ['/spec/keyframes/0/opacity', 'invalid_value'],
    ]);
    expect(issues(docWith({ keyframes: [{ rotate: NaN }] }))).toEqual([
      ['/spec/keyframes/0/rotate', 'invalid_value'],
    ]);
    expect(issues(docWith({ keyframes: [{ x: NaN }] }))).toEqual([
      ['/spec/keyframes/0/x', 'invalid_value'],
    ]);
  });

  it('takes a length for x and y as a number or a number and a unit, and refuses the rest', () => {
    expect(lengthIssueOf(12)).toBeUndefined();
    expect(lengthIssueOf('12px')).toBeUndefined();
    expect(lengthIssueOf('twelve')).toBe('invalid_value');
    expect(lengthIssueOf(true)).toBe('type');
    expect(issues(docWith({ keyframes: [{ x: '12px' }] }))).toEqual([]);
    expect(issues(docWith({ keyframes: [{ y: 'twelve' }] }))).toEqual([
      ['/spec/keyframes/0/y', 'invalid_value'],
    ]);
  });

  it('takes one frame as an object, as well as a list of frames', () => {
    expect(issues(docWith({ keyframes: { scale: 1 } }))).toEqual([]);
    expect(issues(docWith({ keyframes: {} }))).toEqual([
      ['/spec/keyframes', 'empty'],
    ]);
    expect(issues(docWith({ keyframes: { opacity: 1, offset: 2 } }))).toEqual([
      ['/spec/keyframes/offset', 'invalid_value'],
    ]);
    expect(issues(docWith({ keyframes: 'opacity' }))).toEqual([
      ['/spec/keyframes', 'type'],
    ]);
    expect(issues(docWith({ keyframes: [] }))).toEqual([
      ['/spec/keyframes', 'empty'],
    ]);
  });
});

describe('the fields of a spec, branch by branch', () => {
  it('takes a delay that is a finite number from 0', () => {
    expect(issues(docWith({ delay: 0 }))).toEqual([]);
    expect(issues(docWith({ delay: 120 }))).toEqual([]);
    expect(issues(docWith({ delay: -1 }))).toEqual([
      ['/spec/delay', 'invalid_value'],
    ]);
    expect(issues(docWith({ delay: Infinity }))).toEqual([
      ['/spec/delay', 'invalid_value'],
    ]);
    expect(issues(docWith({ delay: '1' }))).toEqual([['/spec/delay', 'type']]);
  });

  it('takes iterations as a whole number above 0', () => {
    expect(issues(docWith({ iterations: 2 }))).toEqual([]);
    expect(issues(docWith({ iterations: 0 }))).toEqual([
      ['/spec/iterations', 'invalid_value'],
    ]);
    expect(issues(docWith({ iterations: 2.5 }))).toEqual([
      ['/spec/iterations', 'invalid_value'],
    ]);
    expect(issues(docWith({ iterations: '2' }))).toEqual([
      ['/spec/iterations', 'type'],
    ]);
  });

  it('takes alternate as a boolean', () => {
    expect(issues(docWith({ alternate: true }))).toEqual([]);
    expect(issues(docWith({ alternate: false }))).toEqual([]);
    expect(issues(docWith({ alternate: 'yes' }))).toEqual([
      ['/spec/alternate', 'type'],
    ]);
  });

  it('takes timingBy as an object of timings, each a token, a curve or a free spring', () => {
    expect(
      issues(
        docWith({
          timingBy: {
            opacity: 'spring.default.effects',
            x: { stiffness: 100, dampingRatio: 0.5 },
          },
        }),
      ),
    ).toEqual([]);
    expect(issues(docWith({ timingBy: 'spring.default.effects' }))).toEqual([
      ['/spec/timingBy', 'type'],
    ]);
    expect(issues(docWith({ timingBy: { opacity: 'spring.fake' } }))).toEqual([
      ['/spec/timingBy/opacity', 'invalid_value'],
    ]);
    expect(issues(docWith({ timingBy: { opacity: 3 } }))).toEqual([
      ['/spec/timingBy/opacity', 'type'],
    ]);
    expect(
      issues(
        docWith({ timingBy: { x: { stiffness: 100, dampingRatio: 0.1 } } }),
      ),
    ).toEqual([['/spec/timingBy/x', 'invalid_value']]);
  });
});

describe('a free spring, in the document and in timingIssues', () => {
  it('takes a spring that the model plays, and refuses one outside its bounds', () => {
    expect(
      issues(docWith({ timing: { stiffness: 100, dampingRatio: 0.5 } })),
    ).toEqual([]);
    expect(
      issues(docWith({ timing: { stiffness: 100, dampingRatio: 0.1 } })),
    ).toEqual([['/spec/timing', 'invalid_value']]);
    expect(
      issues(docWith({ timing: { stiffness: 100, dampingRatio: 1.5 } })),
    ).toEqual([['/spec/timing', 'invalid_value']]);
    expect(
      issues(docWith({ timing: { stiffness: 0, dampingRatio: 0.5 } })),
    ).toEqual([['/spec/timing', 'invalid_value']]);
    expect(
      issues(docWith({ timing: { stiffness: 100001, dampingRatio: 0.5 } })),
    ).toEqual([['/spec/timing', 'invalid_value']]);
    // Settles in more than 5 s: a soft spring is refused by the settle bound, not by its own numbers.
    expect(
      issues(docWith({ timing: { stiffness: 1, dampingRatio: 0.2 } })),
    ).toEqual([['/spec/timing', 'invalid_value']]);
    expect(
      issues(docWith({ timing: { stiffness: '100', dampingRatio: 0.5 } })),
    ).toEqual([['/spec/timing', 'invalid_value']]);
  });

  it('refuses a key that is not stiffness or dampingRatio, and a missing one', () => {
    expect(
      issues(
        docWith({ timing: { stiffness: 100, dampingRatio: 0.5, mass: 1 } }),
      ),
    ).toEqual([['/spec/timing/mass', 'unknown_field']]);
    expect(issues(docWith({ timing: { stiffness: 100 } }))).toEqual([
      ['/spec/timing/dampingRatio', 'required'],
    ]);
  });

  it('is one grammar in timingIssues: a free spring is refused where its form is not taken', () => {
    const spring = { stiffness: 100, dampingRatio: 0.5 };
    expect(timingIssues(spring, ['spring', 'curve', 'free'])).toEqual([]);
    expect(timingIssues(spring, ['spring', 'curve'])).toEqual([
      { path: '', code: 'unsupported' },
    ]);
    expect(timingIssues({ ...spring, dampingRatio: 0.1 }, ['free'])).toEqual([
      { path: '', code: 'invalid_value' },
    ]);
    expect(
      timingIssues({ stiffness: 100, dampingRatio: 0.5, mass: 1 }, ['free']),
    ).toEqual([{ path: '/mass', code: 'unknown_field' }]);
  });
});

describe('the version and the envelope of a document', () => {
  it('refuses a document that is not version 2, and one that is not an object', () => {
    expect(
      issues({ version: 1, spec: { keyframes: [{ opacity: 1 }] } }),
    ).toEqual([['/version', 'invalid_value']]);
    expect(
      issues({ version: '2', spec: { keyframes: [{ opacity: 1 }] } }),
    ).toEqual([['/version', 'type']]);
    expect(issues(null)).toEqual([['', 'type']]);
  });
});
