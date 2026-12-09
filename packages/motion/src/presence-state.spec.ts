import { describe, expect, it } from 'vitest';
import { presencePhaseOf, writePhase } from './presence-state.js';

/** An element that keeps only the attributes it is given: the three DOM methods that the phase reads and writes. */
function elementWith(attributes: Record<string, string> = {}) {
  const map = new Map(Object.entries(attributes));
  const element = {
    getAttribute: (name: string) => map.get(name) ?? null,
    setAttribute: (name: string, value: string) => {
      map.set(name, value);
    },
    removeAttribute: (name: string) => {
      map.delete(name);
    },
  } as unknown as Element;
  return { element, attributes: map };
}

describe('presencePhaseOf', () => {
  it('reads data-motion-phase, whatever data-motion-presence holds', () => {
    const { element } = elementWith({
      'data-motion-phase': 'exit',
      'data-motion-presence': 'present',
    });
    expect(presencePhaseOf(element)).toBe('exit');
  });

  it.each(['entering', 'present', 'exiting'])(
    'reads no phase from data-motion-presence=%s: the attribute names a trigger, not a phase',
    (mark) => {
      expect(
        presencePhaseOf(elementWith({ 'data-motion-presence': mark }).element),
      ).toBeUndefined();
    },
  );

  it('is undefined for an element in no presence, and for values that name no phase', () => {
    expect(presencePhaseOf(elementWith().element)).toBeUndefined();
    expect(
      presencePhaseOf(
        elementWith({ 'data-motion-presence': 'constructor' }).element,
      ),
    ).toBeUndefined();
    expect(
      presencePhaseOf(elementWith({ 'data-motion-phase': 'bogus' }).element),
    ).toBeUndefined();
  });
});

describe('writePhase', () => {
  it('writes data-motion-phase and leaves data-motion-presence as it is', () => {
    const { element, attributes } = elementWith({
      'data-motion-presence': 'present',
    });
    writePhase(element, 'enter');
    expect(attributes.get('data-motion-phase')).toBe('enter');
    expect(attributes.get('data-motion-presence')).toBe('present');
  });

  it('removes data-motion-phase when given null, and nothing else', () => {
    const { element, attributes } = elementWith({
      'data-motion-phase': 'rest',
      'data-motion-presence': 'present',
    });
    writePhase(element, null);
    expect([...attributes.keys()]).toEqual(['data-motion-presence']);
  });
});
