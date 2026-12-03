import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { getMotion, motion, type MotionBinding } from './bind.js';
import { defineMotion } from './define-motion.js';
import { loadContinuous } from './feature-loader.js';

// A page where nothing has loaded the drivers entry: its loop binder is registered only when the entry evaluates. A legacy loop of the
// kind `loop` keeps its place while an attached loop waits for that binder, and gives way once the binder lands (spec §5.1). The shared
// coexistence file loads the drivers entry in its scroll cases, so the rule is proved here, on a page the test alone takes to the entry.

defineMotion('co-loop', {
  verb: 'loop',
  keyframes: [{ scale: 1 }, { scale: 1.1 }, { scale: 1 }],
  pause: 'control',
});

let root: HTMLElement;
let reports: string[];
const made: Attachment[] = [];
const bound: MotionBinding[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** Keeps a legacy binding the test made, so that it is destroyed after the test. */
function legacy<T extends MotionBinding>(binding: T): T {
  bound.push(binding);
  return binding;
}

/** An element in the page, under the root of the test, with a box that a pointer can rest on. */
function element(): HTMLElement {
  const el = document.createElement('div');
  el.style.width = '120px';
  el.style.height = '80px';
  root.append(el);
  return el;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The reports of the package that the spies of the console have received. */
const packageReports = (): string[] =>
  reports.filter((report) => report.startsWith('[@udixio/motion]'));

// The legacy loop of the kind `loop` is loaded once, before the test that binds it.
beforeAll(async () => {
  await loadContinuous();
});

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  reports = [];
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    reports.push(args.map(String).join(' '));
  });
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    reports.push(args.map(String).join(' '));
  });
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  for (const binding of bound.splice(0)) binding.destroy();
  vi.restoreAllMocks();
  root.remove();
  window.scrollTo(0, 0);
});

describe('a legacy kind gives way to a trigger only once the trigger has its binder (spec §5.1)', () => {
  it('a legacy loop survives an attached loop while no loop binder is registered, and is taken once the drivers entry registers one', async () => {
    const el = element();
    const spin = legacy(motion(el, 'co-loop'));
    expect(getMotion(el, 'loop')).toBe(spin);
    attached(attach(el, { loop: { motion: 'co-loop', paused: false } }));
    // The attachment waits: attach asked for the drivers entry, which has not evaluated, so no loop binder is registered yet.
    expect(getMotion(el, 'loop')).toBe(spin);
    expect(packageReports()).toEqual([]);

    // The entry evaluates: its loop binder binds the waiting attachment, and the legacy loop of the kind gives way.
    await import('./driver-entry.js');
    expect(await until(() => getBinding(el, 'loop') !== undefined)).toBe(true);
    expect(getMotion(el, 'loop')).toBeUndefined();
    expect(packageReports()).toEqual([
      '[@udixio/motion] "co-loop" ignored: this element has a loop trigger ("co-loop"), which takes the place of a legacy loop.',
    ]);

    // Once the binder is registered, a loop attached on another element takes the kind at once.
    const other = element();
    legacy(motion(other, 'co-loop'));
    attached(attach(other, { loop: { motion: 'co-loop', paused: false } }));
    expect(getMotion(other, 'loop')).toBeUndefined();
    expect(getBinding(other, 'loop')).toBeDefined();
    // One report per legacy loop that gives way: the same message, twice.
    expect(packageReports()).toEqual([
      '[@udixio/motion] "co-loop" ignored: this element has a loop trigger ("co-loop"), which takes the place of a legacy loop.',
      '[@udixio/motion] "co-loop" ignored: this element has a loop trigger ("co-loop"), which takes the place of a legacy loop.',
    ]);
  });
});
