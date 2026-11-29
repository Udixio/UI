import { describe, expect, it } from 'vitest';
import {
  attributeNames,
  readTriggerAttributes,
  type TriggerLookup,
} from './html-attributes.js';

/** An element of the markup by its attributes: the reading calls only what an element has. */
function markup(attributes: Record<string, string>): Element {
  return {
    getAttribute: (name: string) => attributes[name] ?? null,
    hasAttribute: (name: string) => Object.hasOwn(attributes, name),
    attributes: Object.entries(attributes).map(([name, value]) => ({
      name,
      value,
    })),
  } as unknown as Element;
}

const nothing: TriggerLookup = () => undefined;

/** Three defined triggers: one declares an option, one declares none, and one name is a longer one than another. */
const defined: TriggerLookup = (name) => {
  if (name === 'ping') return { options: ['count'] };
  if (name === 'card') return { options: ['lift-speed'] };
  if (name === 'card-lift' || name === 'bare') return {};
  return undefined;
};

describe('attributeNames', () => {
  it('names the built-in triggers, then their options', () => {
    expect(attributeNames(new Map())).toEqual([
      'data-motion-presence',
      'data-motion-presence-exit',
      'data-motion-presence-enter-on-attach',
      'data-motion-hover',
      'data-motion-press',
      'data-motion-scroll',
      'data-motion-scroll-range',
      'data-motion-scroll-axis',
      'data-motion-scroll-track',
      'data-motion-scroll-container',
    ]);
  });

  it('names each defined trigger and the options it declares, after the built-in ones', () => {
    expect(
      attributeNames(
        new Map([
          ['card', ['lift-speed']],
          ['bare', []],
        ]),
      ).slice(10),
    ).toEqual([
      'data-motion-card',
      'data-motion-card-lift-speed',
      'data-motion-bare',
    ]);
  });
});

describe('readTriggerAttributes', () => {
  it('reads nothing from an element with no trigger attribute', () => {
    expect(
      readTriggerAttributes(
        markup({ class: 'card', 'data-motion': 'fade' }),
        nothing,
      ),
    ).toBeNull();
  });

  it('reads the package own attributes as no trigger, and reports nothing', () => {
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({
        'data-motion-phase': 'rest',
        'data-motion-dragging': '',
        'data-motion-value': 'x',
        'data-motion-shared': 'y',
      }),
      nothing,
      { report: (message) => messages.push(message) },
    );
    expect(read).toBeNull();
    expect(messages).toEqual([]);
  });

  it('reads a presence entry, and an element that is hidden as absent', () => {
    const read = readTriggerAttributes(
      markup({ 'data-motion-presence': 'trig-rise', hidden: '' }),
      nothing,
    );
    expect(read).toMatchObject({
      presence: { enter: 'trig-rise', enterOnAttach: true },
      present: false,
    });
    expect(read?.presence).toHaveProperty('restoreFocus');
  });

  it('reads an exit alone, with no entry, and an exit of none', () => {
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-presence-exit': 'fade' }),
        nothing,
      )?.presence,
    ).toEqual(expect.objectContaining({ exit: 'fade' }));
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-presence-exit': 'fade' }),
        nothing,
      )?.presence,
    ).not.toHaveProperty('enter');
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-presence-exit': 'none' }),
        nothing,
      )?.presence,
    ).toMatchObject({ exit: 'none' });
  });

  it('reads no presence from the old marks of the legacy model', () => {
    for (const mark of ['entering', 'present', 'exiting'])
      expect(
        readTriggerAttributes(
          markup({ 'data-motion-presence': mark }),
          nothing,
        ),
      ).toBeNull();
  });

  it('reads presence-enter-on-attach as a boolean, and the attribute alone as true', () => {
    const presence = { 'data-motion-presence': 'trig-rise' };
    expect(
      readTriggerAttributes(
        markup({
          ...presence,
          'data-motion-presence-enter-on-attach': 'false',
        }),
        nothing,
      )?.presence,
    ).toMatchObject({
      enterOnAttach: false,
    });
    expect(
      readTriggerAttributes(
        markup({ ...presence, 'data-motion-presence-enter-on-attach': '' }),
        nothing,
      )?.presence,
    ).toMatchObject({
      enterOnAttach: true,
    });
  });

  it('reports a boolean that is neither true nor false, and applies the default', () => {
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({
        'data-motion-presence': 'trig-rise',
        'data-motion-presence-enter-on-attach': 'maybe',
      }),
      nothing,
      { report: (message) => messages.push(message), enterOnAttach: false },
    );
    expect(read?.presence).toMatchObject({ enterOnAttach: false });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(
      'data-motion-presence-enter-on-attach="maybe"',
    );
  });

  it('reads hover and press by their motion names', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-hover': 'trig-lift',
          'data-motion-press': 'trig-dip',
        }),
        nothing,
      ),
    ).toEqual({
      hover: 'trig-lift',
      press: 'trig-dip',
    });
  });

  it('reads a scroll with its options, and a range of two offsets split on the comma', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-scroll': 'trig-parallax',
          'data-motion-scroll-range': 'entry 0%, cover 50%',
          'data-motion-scroll-axis': 'inline',
          'data-motion-scroll-track': 'container',
        }),
        nothing,
      ),
    ).toEqual({
      scroll: {
        motion: 'trig-parallax',
        range: ['entry 0%', 'cover 50%'],
        axis: 'inline',
        track: 'container',
      },
    });
  });

  it('reads a scroll range name as it is, and a scroll alone as its motion', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-scroll': 'trig-parallax',
          'data-motion-scroll-range': 'cover',
        }),
        nothing,
      ),
    ).toEqual({
      scroll: { motion: 'trig-parallax', range: 'cover' },
    });
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-scroll': 'trig-parallax' }),
        nothing,
      ),
    ).toEqual({ scroll: 'trig-parallax' });
  });

  it('reports an unknown option of a built-in trigger, and ignores it', () => {
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({
        'data-motion-hover': 'trig-lift',
        'data-motion-hover-hold': '',
      }),
      nothing,
      {
        report: (message) => messages.push(message),
      },
    );
    expect(read).toEqual({ hover: 'trig-lift' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-hover-hold');
  });

  it('reads a defined trigger by its motion, with the options it declares', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-ping': 'trig-lift',
          'data-motion-ping-count': '2',
        }),
        defined,
      ),
    ).toEqual({
      triggers: { ping: { motion: 'trig-lift', count: '2' } },
    });
  });

  it('reads a defined trigger without options as its motion', () => {
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-bare': 'trig-lift' }),
        defined,
      ),
    ).toEqual({ triggers: { bare: 'trig-lift' } });
  });

  it('reports an undeclared option of a defined trigger, and ignores it', () => {
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({
        'data-motion-ping': 'trig-lift',
        'data-motion-ping-speed': '3',
      }),
      defined,
      {
        report: (message) => messages.push(message),
      },
    );
    expect(read).toEqual({ triggers: { ping: 'trig-lift' } });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-ping-speed');
  });

  it('gives an option with no motion name no trigger', () => {
    expect(
      readTriggerAttributes(markup({ 'data-motion-ping-count': '2' }), defined),
    ).toBeNull();
  });

  it('reads a defined name that is a longer defined name, not an option of the shorter one', () => {
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-card-lift': 'trig-lift' }),
        defined,
      ),
    ).toEqual({
      triggers: { 'card-lift': 'trig-lift' },
    });
  });
});
