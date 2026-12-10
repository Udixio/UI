// presenceMarkTaking: whether a presence of a list takes the rest phase of its host, which a server render marks so that the
// presence binds settled in the browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach } from './attach.js';
import { presenceMarkTaking } from './presence-state.js';
import { defineMotion } from './define-motion.js';
import { reserveMotion } from './slots.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const fade = defineMotion('fade', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
const press = defineMotion('press', {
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
  it('a host with no box to give takes none, on itself or on the box it declares', () => {
    host.setAttribute('data-motion-box', 'none');
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
    host.setAttribute('data-motion-box', 'child');
    const box = document.createElement('div');
    box.setAttribute('data-motion-box', 'none');
    host.append(box);
    expect(presenceMarkTaking(host, [fade.spec])).toBe('none');
  });

  it('a presence a component reserves on the box takes none, and takes the rest phase again once released', () => {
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
});
