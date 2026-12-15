import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { connectMotion } from './connect.js';
import { defineMotion } from './define-motion.js';
import { defineGesture } from './gesture.js';
import { gesture, getGesture } from './gesture-binding.js';
import {
  loadAttributes,
  loadGestures,
  loadSequences,
  loadStates,
  loadValues,
} from './feature-loader.js';
import {
  attach,
  attachmentsOf,
  getBinding,
  type Attachment,
} from './attach.js';
import { getValue, value } from './value-binding.js';
import { defineValue } from './value.js';
import { inspect, revert, type MotionInspection } from './scope-entry.js';
import { defineSequence, sequence } from './sequence.js';
import { reserveMotion } from './reservations.js';

defineMotion('scope-fade', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
defineGesture('scope-card', {
  type: 'drag',
  bounds: 'none',
  alternative: 'arrows',
});
defineValue('scope-count', {
  source: 'state',
  range: [0, 100],
  timing: 'none',
});
defineSequence('scope-steps', {
  steps: { title: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } },
});

// The attributes a connection reads, and the value and gesture modules, load on the first use of their kind: these tests run with them loaded.
beforeAll(async () => {
  await loadAttributes();
  await loadValues();
  await loadGestures();
  await loadSequences();
});

let page: HTMLElement;
let section: HTMLElement;
let disconnects: Array<() => void>;

beforeEach(() => {
  page = document.createElement('div');
  section = document.createElement('section');
  page.append(section);
  document.body.append(page);
  disconnects = [];
  window.scrollTo(0, 0);
});

afterEach(() => {
  for (const disconnect of disconnects) disconnect();
  page.remove();
  delete document.documentElement.dataset.motionPolicy;
  vi.restoreAllMocks();
});

function element(parent: HTMLElement = section, id = ''): HTMLElement {
  const el = document.createElement('div');
  if (id) el.id = id;
  parent.append(el);
  return el;
}

/** Two frames: the attribute observer has reported. */
const twoFrames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

it('revert destroys the value and the gesture bound under the root', () => {
  const target = element();
  value(target, 'scope-count');
  gesture(target, 'scope-card');
  revert(section);
  expect(getValue(target, 'scope-count')).toBeUndefined();
  expect(getGesture(target)).toBeUndefined();
  expect(target.style.touchAction).toBe('');
});

it('revert stops the connection that covers the root: a later change is not bound, and a new connection binds it again', async () => {
  const target = element();
  target.setAttribute('data-motion-presence', 'scope-fade');
  disconnects.push(connectMotion({ root: page }));
  await twoFrames();
  expect(getBinding(target, 'presence')).toBeDefined();
  revert(section);
  expect(getBinding(target, 'presence')).toBeUndefined();
  target.removeAttribute('data-motion-presence');
  target.setAttribute('data-motion-presence', 'scope-fade');
  await twoFrames();
  expect(getBinding(target, 'presence')).toBeUndefined();
  disconnects.push(connectMotion({ root: section }));
  await twoFrames();
  expect(getBinding(target, 'presence')).toBeDefined();
});

it('revert stops a connection rooted inside the reverted root, which binds nothing after that', async () => {
  const target = element();
  disconnects.push(connectMotion({ root: section }));
  revert(page);
  target.setAttribute('data-motion-presence', 'scope-fade');
  await twoFrames();
  expect(getBinding(target, 'presence')).toBeUndefined();
});

it('inspect lists the values and the gestures under the root by name and state, and is serialisable', () => {
  const target = element(section, 'scope-target');
  value(target, 'scope-count');
  gesture(target, 'scope-card');
  const report: MotionInspection = inspect(section);
  expect(report.values).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        element: expect.stringContaining('#scope-target'),
        name: 'scope-count',
      }),
    ]),
  );
  expect(report.gestures).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        element: expect.stringContaining('#scope-target'),
        name: 'scope-card',
      }),
    ]),
  );
  expect(report.definitions).toContain('scope-enter');
  expect(JSON.parse(JSON.stringify(report))).toEqual(report);
});

it('inspect gives one row of each list, with exactly the fields the row names', () => {
  const target = element(section, 'scope-row');
  value(target, 'scope-count');
  gesture(target, 'scope-card');
  const stage = element(section, 'scope-stage');
  sequence(stage, 'scope-steps', { settled: true });
  const hold = reserveMotion(target, { presence: true }, 'scope-owner');
  const report = inspect(section);
  expect(report.values).toEqual([
    { element: expect.stringContaining('#scope-row'), name: 'scope-count' },
  ]);
  expect(report.gestures).toEqual([
    { element: expect.stringContaining('#scope-row'), name: 'scope-card' },
  ]);
  expect(report.sequences).toEqual([
    { element: expect.stringContaining('#scope-stage'), state: 'idle' },
  ]);
  expect(report.reservations).toEqual([
    {
      element: expect.stringContaining('#scope-row'),
      owner: 'scope-owner',
      channels: [],
      presence: true,
      layout: false,
    },
  ]);
  hold.release();
});

it('inspect gives no row a kind or a verb', () => {
  const card = element(section);
  const attachment = attach(card, {
    presence: 'scope-enter',
    hover: 'scope-lift',
  });
  const report = inspect(section);
  const rows = [
    ...report.values,
    ...report.gestures,
    ...report.sequences,
    ...report.reservations,
    ...report.attachments.flatMap((entry) => entry.bindings),
    ...report.attachments.flatMap((entry) => entry.claims),
  ];
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row).not.toHaveProperty('kind');
    expect(row).not.toHaveProperty('verb');
  }
  attachment.detach();
});

it('inspect reports the document policy under reduced motion, and no policy otherwise', () => {
  expect(inspect(section).policy).toEqual({ reduced: false, source: 'none' });
  document.documentElement.dataset.motionPolicy = 'reduce';
  expect(inspect(section).policy).toEqual({
    reduced: true,
    source: 'document',
  });
});

it('importing the scope entry exposes inspect on globalThis.udixio.motion in development', async () => {
  await import('./scope-entry.js');
  const host = globalThis as unknown as {
    udixio?: { motion?: { inspect?: unknown } };
  };
  expect(host.udixio?.motion?.inspect).toBe(inspect);
});

defineMotion('scope-enter', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('scope-lift', { keyframes: { scale: 1.04 } });
defineMotion('scope-dip', { keyframes: { scale: 0.96 } });

it('revert detaches an attachment at once, and nothing of it is left on the element', async () => {
  const card = element();
  attach(card, { presence: 'scope-enter', hover: 'scope-lift' });
  expect(attachmentsOf(card)).toHaveLength(1);
  revert(section);
  expect(attachmentsOf(card)).toHaveLength(0);
  // The states entry lands after the revert: a hover that was still waiting for it would bind now.
  await loadStates();
  await twoFrames();
  await twoFrames();
  expect(getBinding(card, 'hover')).toBeUndefined();
  expect(card.hasAttribute('data-motion-phase')).toBe(false);
  expect(card.getAnimations()).toHaveLength(0);
  expect(card.style.scale).toBe('');
  expect(card.style.opacity).toBe('');
});

describe('the attachments of the engine under the root', () => {
  const attachments: Attachment[] = [];

  beforeAll(async () => {
    await loadStates();
  });

  afterEach(() => {
    for (const attachment of attachments.splice(0)) attachment.detach();
  });

  /** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
  async function until(done: () => boolean, cap = 120): Promise<boolean> {
    for (let frame = 0; frame < cap && !done(); frame++) await twoFrames();
    return done();
  }

  it('O2: inspect lists the triggers of an attached element and its claims per channel, by owner', async () => {
    const card = element();
    attachments.push(attach(card, { hover: 'scope-lift', press: 'scope-dip' }));
    card.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(await until(() => getBinding(card, 'hover')?.active === true)).toBe(
      true,
    );
    expect(
      await until(() => inspect(section).attachments[0]?.claims.length === 2),
    ).toBe(true);
    const report = inspect(section);
    expect(report.attachments).toEqual([
      {
        element: expect.stringContaining('div'),
        bound: true,
        triggers: ['hover', 'press'],
        bindings: [
          {
            trigger: 'hover',
            contract: 'state',
            active: true,
            motion: 'scope-lift',
          },
          {
            trigger: 'press',
            contract: 'state',
            active: false,
            motion: 'scope-dip',
          },
        ],
        claims: [
          { channel: 'scaleX', level: 5, source: 'hover', top: true },
          { channel: 'scaleY', level: 5, source: 'hover', top: true },
        ],
      },
    ]);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });

  it('O3: inspect pins the rows of an inline spec, a press and a layout, and gives each attachment its own claims', async () => {
    const card = element();
    attachments.push(attach(card, { hover: { keyframes: { scale: 1.04 } } }));
    attachments.push(attach(card, { press: 'scope-fade' }));
    attachments.push(attach(element(), { layout: true }));
    card.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(await until(() => getBinding(card, 'hover')?.active === true)).toBe(
      true,
    );
    card.dispatchEvent(
      new PointerEvent('pointerdown', {
        button: 0,
        isPrimary: true,
        pointerId: 1,
        pointerType: 'mouse',
        bubbles: true,
      }),
    );
    expect(await until(() => getBinding(card, 'press')?.active === true)).toBe(
      true,
    );
    expect(
      await until(
        () =>
          inspect(section).attachments[1]?.claims.length === 1 &&
          inspect(section).attachments[2]?.bindings.length === 1,
      ),
    ).toBe(true);
    expect(inspect(section).attachments).toEqual([
      {
        element: expect.stringContaining('div'),
        bound: true,
        triggers: ['hover'],
        bindings: [
          {
            trigger: 'hover',
            contract: 'state',
            active: true,
            motion: 'inline',
          },
        ],
        claims: [
          { channel: 'scaleX', level: 5, source: 'hover', top: true },
          { channel: 'scaleY', level: 5, source: 'hover', top: true },
        ],
      },
      {
        element: expect.stringContaining('div'),
        bound: true,
        triggers: ['press'],
        bindings: [
          {
            trigger: 'press',
            contract: 'state',
            active: true,
            motion: 'scope-fade',
          },
        ],
        claims: [{ channel: 'opacity', level: 7, source: 'press', top: true }],
      },
      {
        element: expect.stringContaining('div'),
        bound: true,
        triggers: ['layout'],
        bindings: [
          { trigger: 'layout', contract: 'event', active: false, motion: null },
        ],
        claims: [],
      },
    ]);
  });

  it('O2: revert detaches the triggers: nothing inline, no animation, no mark, and no listener', async () => {
    const card = element();
    attachments.push(
      attach(card, { presence: 'scope-enter', hover: 'scope-lift' }),
    );
    expect(
      await until(
        () =>
          getBinding(card, 'hover') !== undefined &&
          card.hasAttribute('data-motion-phase'),
      ),
    ).toBe(true);
    card.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(await until(() => getBinding(card, 'hover')?.active === true)).toBe(
      true,
    );
    revert(section);
    expect(card.style.scale).toBe('');
    expect(card.style.opacity).toBe('');
    expect(card.getAnimations()).toHaveLength(0);
    expect(card.hasAttribute('data-motion-phase')).toBe(false);
    expect(inspect(section).attachments).toEqual([]);
    card.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    await twoFrames();
    await twoFrames();
    expect(card.getAnimations()).toHaveLength(0);
    expect(card.style.scale).toBe('');
  });
});

it('revert detaches every attachment under the root and its descendants, and leaves the attachments outside it (attach)', () => {
  const inside = element();
  const nested = element(inside);
  const outside = element(page);
  attach(inside, { presence: 'scope-enter' });
  attach(nested, { hover: 'scope-lift' });
  const kept = attach(outside, { presence: 'scope-dip' });
  revert(section);
  expect(attachmentsOf(inside)).toHaveLength(0);
  expect(attachmentsOf(nested)).toHaveLength(0);
  expect(getBinding(outside, 'presence')).toBeDefined();
  kept.detach();
});

it('inspect is read-only: the page and its attachments are the same after it (attach)', () => {
  const target = element();
  const attachment = attach(target, { presence: 'scope-enter' });
  const before = section.outerHTML;
  const count = attachmentsOf(target).length;
  inspect(section);
  expect(section.outerHTML).toBe(before);
  expect(attachmentsOf(target)).toHaveLength(count);
  attachment.detach();
});
