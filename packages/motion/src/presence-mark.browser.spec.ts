// presenceMarkTaking: whether a presence of a list takes the legacy presence mark of its host, which an adapter writes on the
// server so that the presence binds settled in the browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach } from './attach.js';
import { motionsWhenDefined, presenceMarkTaking } from './bind.js';
import { defineMotion } from './define-motion.js';
import { reserveMotion } from './slots.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const fade = defineMotion('fade', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
const press = defineMotion('press', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});
import './providers/waapi.js';

let host: HTMLElement;
const cleanups: (() => void)[] = [];

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  host.remove();
  vi.restoreAllMocks();
});

/** A name unique to a test, so that a definition does not leak into the next one. */
let counter = 0;
const fresh = (base: string) => `pm-${base}-${++counter}`;

/** A host declared with no box, whose box is its only child: what an Angular host and React's wrapper are. */
function boxlessHost(): HTMLElement {
  host.setAttribute('data-motion-box', 'child');
  const box = document.createElement('div');
  host.append(box);
  return box;
}

describe('presenceMarkTaking', () => {
  it('a list whose defined motion is a presence takes the mark, wherever it is listed', () => {
    const presence = fresh('fade');
    defineMotion(presence, fade.spec);
    const emphasis = fresh('press');
    defineMotion(emphasis, press.spec);
    expect(presenceMarkTaking(host, [presence])).toBe('takes');
    expect(presenceMarkTaking(host, [emphasis, presence])).toBe('takes');
    expect(presenceMarkTaking(host, [fade.spec])).toBe('takes');
  });

  it('a list with no presence takes none: an emphasis, a motion without a verb, an empty list', () => {
    const emphasis = fresh('press');
    defineMotion(emphasis, press.spec);
    expect(presenceMarkTaking(host, [emphasis])).toBe('none');
    expect(
      presenceMarkTaking(host, [
        { keyframes: [{ opacity: 0 }, { opacity: 1 }] },
      ]),
    ).toBe('none');
    expect(presenceMarkTaking(host, [])).toBe('none');
  });

  it('a host with no box to give takes none, on itself or on the box it declares', () => {
    host.setAttribute('data-motion-box', 'none');
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
    host.setAttribute('data-motion-box', 'child');
    const box = document.createElement('div');
    box.setAttribute('data-motion-box', 'none');
    host.append(box);
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
  });

  it('a presence a component reserves on the box takes none, and takes the mark again once released', () => {
    const box = boxlessHost();
    const release = reserveMotion(box, 'presence', 'Snackbar');
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
    release();
    expect(presenceMarkTaking(host, [fade.spec])).toBe('takes');
  });

  it('a presence that a trigger of an attachment takes takes none', () => {
    const attachment = attach(host, { presence: fade.spec, present: true });
    cleanups.push(() => attachment.detach());
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
  });

  it('a list that waits for a name waits, and its definition answers', () => {
    const later = fresh('later');
    const other = fresh('other');
    expect(presenceMarkTaking(host, [later])).toBe('waiting');
    defineMotion(later, fade.spec);
    expect(presenceMarkTaking(host, [later])).toBe('takes');
    expect(presenceMarkTaking(host, [other])).toBe('waiting');
    defineMotion(other, press.spec);
    expect(presenceMarkTaking(host, [other])).toBe('none');
  });

  it('a defined presence answers at once, whatever a name of the list still waits for', () => {
    expect(presenceMarkTaking(host, [fresh('later'), fade.spec])).toBe('takes');
  });

  it('agrees with the binding: the presence that binds keeps the mark, and a reserved one leaves it untouched', () => {
    const box = boxlessHost();
    host.setAttribute('data-motion-presence', 'present');
    const bound = motionsWhenDefined(host, [fade.spec]);
    cleanups.push(() => bound.forEach((each) => each.destroy()));
    expect(presenceMarkTaking(host, [fade.spec])).toBe('takes');
    expect(host.getAttribute('data-motion-presence')).toBe('present');
    bound.forEach((each) => each.destroy());

    host.setAttribute('data-motion-presence', 'present');
    const release = reserveMotion(box, 'presence', 'Snackbar');
    cleanups.push(release);
    const refused = motionsWhenDefined(host, [fade.spec]);
    cleanups.push(() => refused.forEach((each) => each.destroy()));
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
    expect(host.getAttribute('data-motion-presence')).toBe('present');
  });

  it('finds a marked box that is not the first child, and its "none" there', () => {
    host.setAttribute('data-motion-box', 'child');
    const first = document.createElement('span');
    const box = document.createElement('div');
    box.setAttribute('data-motion-box', '');
    host.append(first, box);
    const release = reserveMotion(box, 'presence', 'Snackbar');
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
    release();
    expect(presenceMarkTaking(host, [fade.spec])).toBe('takes');
    box.setAttribute('data-motion-box', 'none');
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
  });

  it('reads the markup alone: no computed style, so that it answers on a server render', () => {
    const detached = document.createElement('div');
    detached.setAttribute('data-motion-box', 'child');
    detached.append(document.createElement('div'));
    const computed = vi.spyOn(window, 'getComputedStyle');
    expect(presenceMarkTaking(detached, [fade.spec])).toBe('takes');
    expect(computed).not.toHaveBeenCalled();
  });
});
