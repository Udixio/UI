import { describe, expect, it, vi } from 'vitest';
import type { BuiltInBinder } from './binders/shared.js';

// The trigger definitions read the engine's binders from a table, without evaluating a module for it: each test starts with a fresh
// registry, and imports nothing else of `src` before its first assertion.

describe('trigger definitions', () => {
  it("the engine's four triggers have their binder with no module evaluated for it", async () => {
    vi.resetModules();
    const { definitionOf, hasBuiltInDefinition } =
      await import('./trigger-definitions.js');
    for (const name of ['presence', 'change', 'in-view', 'layout'])
      expect(hasBuiltInDefinition(name), name).toBe(true);

    const { presenceTrigger } = await import('./triggers/presence.js');
    expect(definitionOf('presence')).toEqual({ binder: presenceTrigger });
    const { bindChange } = await import('./binders/change.js');
    expect(definitionOf('change')).toEqual({ binder: bindChange });
    const { bindInView } = await import('./binders/in-view.js');
    expect(definitionOf('in-view')).toEqual({ binder: bindInView });
    const { bindLayout } = await import('./binders/layout.js');
    expect(definitionOf('layout')).toEqual({ binder: bindLayout });
  });

  it('a binder registered at run time is found first, and the last registration wins', async () => {
    vi.resetModules();
    const { addBinder, definitionOf } =
      await import('./trigger-definitions.js');
    const first: BuiltInBinder = () => {
      throw new Error('the first registration must not be found');
    };
    const second: BuiltInBinder = () => {
      throw new Error('the second registration is not bound here');
    };
    addBinder('change', first);
    addBinder('change', second);
    expect(definitionOf('change')).toEqual({ binder: second });
  });

  it('loop has no binder until the drivers entry registers it', async () => {
    vi.resetModules();
    const { hasBuiltInDefinition } = await import('./trigger-definitions.js');
    expect(hasBuiltInDefinition('loop')).toBe(false);
    await import('./driver-entry.js');
    expect(hasBuiltInDefinition('loop')).toBe(true);
  });

  it('a name that Object.prototype has resolves to nothing', async () => {
    vi.resetModules();
    const { definitionOf, hasBuiltInDefinition } =
      await import('./trigger-definitions.js');
    expect(hasBuiltInDefinition('constructor')).toBe(false);
    expect(definitionOf('constructor')).toBeUndefined();
  });
});
