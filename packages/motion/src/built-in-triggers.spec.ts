import { describe, expect, it } from 'vitest';
import { BUILT_IN_OPTIONS } from './html-attributes.js';
import {
  BUILT_IN_TRIGGERS,
  builtInFactsOf,
  MARKUP_TRIGGERS,
} from './built-in-triggers.js';
import { STARTING_TRIGGERS } from './connect.js';

describe('the triggers the markup reads', () => {
  it('are the built-in triggers that the HTML reader has options for', () => {
    expect(MARKUP_TRIGGERS).toEqual(Object.keys(BUILT_IN_OPTIONS));
    for (const name of MARKUP_TRIGGERS)
      expect(BUILT_IN_TRIGGERS).toContain(name);
  });

  it('are the only built-in names the scanner starts on, with presence-exit', () => {
    expect(STARTING_TRIGGERS).toEqual([
      ...Object.keys(BUILT_IN_OPTIONS),
      'presence-exit',
    ]);
  });
});

describe('the facts of the presence row', () => {
  it('its value gives an enter and an exit, and a change of its value keeps its binding', () => {
    expect(builtInFactsOf('presence')?.enterAndExit).toBe(true);
    expect(builtInFactsOf('presence')?.keepsBinding).toBe(true);
  });

  it('no other built-in trigger gives that shape of value or keeps its binding', () => {
    for (const name of BUILT_IN_TRIGGERS.filter(
      (trigger) => trigger !== 'presence',
    )) {
      expect(builtInFactsOf(name)?.enterAndExit).toBeUndefined();
      expect(builtInFactsOf(name)?.keepsBinding).toBeUndefined();
    }
  });
});
