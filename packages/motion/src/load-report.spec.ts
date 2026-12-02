import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// The reported entries are remembered by the module, so each test loads a fresh copy of it.
type LoadReport = typeof import('./load-report.js');

const TEXT =
  '[@udixio/motion] The text entry did not load: a split motion plays its element whole, and the next bind tries again after a short wait.';
const CONTINUOUS =
  '[@udixio/motion] The continuous entry did not load: a scrub or a loop stays in its stylesheet state, and the next bind tries again after a short wait.';
const LAYOUT =
  '[@udixio/motion] The layout entry did not load: a layout motion is not followed, and the next bind tries again after a short wait.';

const AXIS_SPLIT =
  '[@udixio/motion] The axis-split entry did not load: two motions on the two axes of translate or scale cover each other, and the next motion on such an element tries again after a short wait.';

let reportLoadFailure: LoadReport['reportLoadFailure'];
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  vi.resetModules();
  ({ reportLoadFailure } = await import('./load-report.js'));
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

it('each entry is reported with its sentence and the error', () => {
  const error = new Error('the network is lost');
  reportLoadFailure('text', error);
  reportLoadFailure('continuous', error);
  reportLoadFailure('layout', error);
  expect(warn.mock.calls).toEqual([
    [TEXT, error],
    [CONTINUOUS, error],
    [LAYOUT, error],
  ]);
});

it('an entry is reported once, however often it fails', () => {
  reportLoadFailure('continuous', new Error('first'));
  reportLoadFailure('continuous', new Error('second'));
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]?.[0]).toBe(CONTINUOUS);
});

it('two entries are reported apart', () => {
  reportLoadFailure('text', new Error('text'));
  reportLoadFailure('layout', new Error('layout'));
  expect(warn).toHaveBeenCalledTimes(2);
  expect(warn.mock.calls[0]?.[0]).toBe(TEXT);
  expect(warn.mock.calls[1]?.[0]).toBe(LAYOUT);
});

it('the axis-split entry is reported with its sentence, once', () => {
  const error = new Error('the network is lost');
  reportLoadFailure('axis-split', error);
  reportLoadFailure('axis-split', new Error('again'));
  expect(warn.mock.calls).toEqual([[AXIS_SPLIT, error]]);
});
