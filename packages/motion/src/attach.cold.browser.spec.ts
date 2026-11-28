import { describe, expect, it, vi } from 'vitest';
import { attach, getBinding } from './attach.js';
import { defineMotion } from './define-motion.js';
import { engineModule } from './feature-loader.js';
import { defineTrigger } from './trigger.js';

// This file runs with the engine cold: nothing here imports the engine entry at its top level. Its one test makes its
// attachments before the entry is imported, then imports it, then checks what waited for it.

defineTrigger('cold-state', {
  contract: 'state',
  watch(element, set) {
    set(element.hasAttribute('data-active'));
    const observer = new MutationObserver(() =>
      set(element.hasAttribute('data-active')),
    );
    observer.observe(element, {
      attributes: true,
      attributeFilter: ['data-active'],
    });
    return () => observer.disconnect();
  },
});
defineTrigger('cold-ping', {
  contract: 'event',
  watch(element, fire) {
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});
defineMotion('cold-pulse', { keyframes: [{ opacity: 0.2 }, { opacity: 1 }] });
defineMotion('cold-lift', { keyframes: { scale: 1.1 } });

/** An element in the page. */
function element(): HTMLElement {
  const el = document.createElement('div');
  document.body.append(el);
  return el;
}

describe('attach before the engine lands', () => {
  it('keeps the calls that wait for it, the first holder of a name, and a name defined after the entry', async () => {
    expect(engineModule()).toBeUndefined();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Asked twice before the engine lands: the first call is cancelled at once, and the last one applies.
    const presence = attach(element(), {
      triggers: { 'cold-state': 'cold-lift' },
    });
    const superseded = presence.setPresent(true);
    const last = presence.setPresent(false);

    // Detached before the engine lands: its pending call resolves cancelled.
    const gone = attach(element(), { triggers: { 'cold-ping': 'cold-pulse' } });
    const dropped = gone.setPresent(true);
    gone.detach();

    // Made before the entry: it holds the name once the engine lands.
    const holder = element();
    attach(
      holder,
      { triggers: { 'cold-ping': 'cold-pulse' } },
      { development: true },
    );

    // Made before the entry, for a motion that is not defined yet: it waits for the definition.
    const late = element();
    late.setAttribute('data-active', '');
    attach(
      late,
      { triggers: { 'cold-state': 'cold-late' } },
      { development: true },
    );

    await import('./engine-entry.js');
    expect(engineModule()).toBeDefined();

    // Made once the entry is in: the attachment made before it still holds the name, so this one does not attach it.
    const later = attach(
      holder,
      { triggers: { 'cold-ping': 'cold-pulse' } },
      { development: true },
    );
    expect(getBinding(holder, 'cold-ping')).toBeDefined();
    expect(later.binding('cold-ping')).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);

    expect(getBinding(late, 'cold-state')).toBeUndefined();
    defineMotion('cold-late', { keyframes: { scale: 1.2 } });
    expect(getBinding(late, 'cold-state')?.active).toBe(true);

    expect(await superseded).toBe('cancelled');
    expect(await dropped).toBe('cancelled');
    expect(await last).toBe('finished');
  });
});
