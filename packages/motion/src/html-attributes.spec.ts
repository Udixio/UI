import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_FACTS,
  MARKUP_ELSEWHERE,
  MARKUP_TRIGGERS,
} from './built-in-triggers.js';
import {
  attributeNames,
  BUILT_IN_OPTIONS,
  readTriggerAttributes,
  type TriggerLookup,
} from './html-attributes.js';

/**
 * An element of the markup by its attributes: the reading calls only what an element has. `document` answers the selectors of the
 * element, as its owner document does.
 */
function markup(
  attributes: Record<string, string>,
  document: { querySelector(selector: string): Element | null } = {
    querySelector: () => null,
  },
): Element {
  return {
    getAttribute: (name: string) => attributes[name] ?? null,
    hasAttribute: (name: string) => Object.hasOwn(attributes, name),
    attributes: Object.entries(attributes).map(([name, value]) => ({
      name,
      value,
    })),
    ownerDocument: document,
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
  it('names the built-in triggers, then their options, then the targets', () => {
    expect(attributeNames(new Map())).toEqual([
      'data-motion-presence',
      'data-motion-presence-exit',
      'data-motion-presence-enter-on-attach',
      'data-motion-presence-flow',
      'data-motion-hover',
      'data-motion-hover-hold',
      'data-motion-press',
      'data-motion-press-hold',
      'data-motion-scroll',
      'data-motion-scroll-range',
      'data-motion-scroll-axis',
      'data-motion-scroll-track',
      'data-motion-scroll-container',
      'data-motion-focus',
      'data-motion-focus-within',
      'data-motion-focus-hold',
      'data-motion-change',
      'data-motion-change-watch',
      'data-motion-change-interrupt',
      'data-motion-change-at-end',
      'data-motion-in-view',
      'data-motion-in-view-once',
      'data-motion-in-view-root',
      'data-motion-in-view-margin',
      'data-motion-in-view-amount',
      'data-motion-in-view-axis',
      'data-motion-in-view-play-when-visible',
      'data-motion-in-view-at-end',
      'data-motion-pointer',
      'data-motion-pointer-area',
      'data-motion-pointer-axis',
      'data-motion-loop',
      'data-motion-loop-paused',
      'data-motion-layout',
      'data-motion-layout-watch',
      'data-motion-layout-timing',
      'data-motion-layout-interrupt',
      'data-motion-stagger',
      'data-motion-stagger-origin',
      'data-motion-split',
    ]);
  });

  it('names each defined trigger and the options it declares, after the built-in ones', () => {
    expect(
      attributeNames(
        new Map([
          ['card', ['lift-speed']],
          ['bare', []],
        ]),
      ).slice(attributeNames(new Map()).length),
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

  it('reads the values entering, present and exiting of data-motion-presence as motion names, which no word reserves', () => {
    for (const mark of ['entering', 'present', 'exiting'])
      expect(
        readTriggerAttributes(markup({ 'data-motion-presence': mark }), nothing)
          ?.presence,
      ).toMatchObject({ enter: mark });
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

  it('reads presence-flow as keep or release, and reports any other word', () => {
    const presence = { 'data-motion-presence': 'trig-rise' };
    expect(
      readTriggerAttributes(
        markup({ ...presence, 'data-motion-presence-flow': 'release' }),
        nothing,
      )?.presence,
    ).toMatchObject({ flow: 'release' });
    expect(
      readTriggerAttributes(
        markup({ ...presence, 'data-motion-presence-flow': 'keep' }),
        nothing,
      )?.presence,
    ).toMatchObject({ flow: 'keep' });
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({ ...presence, 'data-motion-presence-flow': 'sideways' }),
      nothing,
      { report: (message) => messages.push(message) },
    );
    expect(
      (read?.presence as { flow?: unknown } | undefined)?.flow,
    ).toBeUndefined();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-presence-flow="sideways"');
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
        'data-motion-hover-bogus': '',
      }),
      nothing,
      {
        report: (message) => messages.push(message),
      },
    );
    expect(read).toEqual({ hover: 'trig-lift' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-hover-bogus');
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

describe('the built-in triggers the markup reads', () => {
  it('reads focus with its within and hold flags', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-focus': 'trig-lift',
          'data-motion-focus-within': '',
        }),
        nothing,
      ),
    ).toEqual({ focus: { motion: 'trig-lift', within: true } });
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-focus': 'trig-lift',
          'data-motion-focus-hold': 'false',
        }),
        nothing,
      ),
    ).toEqual({ focus: { motion: 'trig-lift', hold: false } });
  });

  it('reads hover and press with their hold flag, and the attribute alone as true', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-hover': 'trig-wiggle',
          'data-motion-hover-hold': 'false',
          'data-motion-press': 'trig-dip',
          'data-motion-press-hold': '',
        }),
        nothing,
      ),
    ).toEqual({
      hover: { motion: 'trig-wiggle', hold: false },
      press: { motion: 'trig-dip', hold: true },
    });
  });

  it('reads change with its watched value as written, and its interrupt and end', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-change': 'trig-shake',
          'data-motion-change-watch': '3',
          'data-motion-change-interrupt': 'carry',
          'data-motion-change-at-end': 'keep',
        }),
        nothing,
      ),
    ).toEqual({
      change: {
        motion: 'trig-shake',
        watch: '3',
        interrupt: 'carry',
        atEnd: 'keep',
      },
    });
  });

  it('reads in-view with each of its options, and its root by its selector', () => {
    const frame = { id: 'frame' } as unknown as Element;
    const document = {
      querySelector: (selector: string) =>
        selector === '#frame' ? frame : null,
    };
    const read = readTriggerAttributes(
      markup(
        {
          'data-motion-in-view': 'trig-rise',
          'data-motion-in-view-once': 'false',
          'data-motion-in-view-root': '#frame',
          'data-motion-in-view-margin': '-20%',
          'data-motion-in-view-amount': '0.5',
          'data-motion-in-view-axis': 'inline',
          'data-motion-in-view-play-when-visible': '',
          'data-motion-in-view-at-end': 'release',
        },
        document,
      ),
      nothing,
    );
    expect(read).toEqual({
      inView: {
        motion: 'trig-rise',
        once: false,
        root: frame,
        margin: '-20%',
        amount: 0.5,
        axis: 'inline',
        playWhenVisible: true,
        atEnd: 'release',
      },
    });
    expect((read?.inView as { root?: unknown }).root).toBe(frame);
  });

  it('data-motion-in-view-play-when-visible="false" reads playWhenVisible false, and the attribute absent leaves it undefined', () => {
    const read = readTriggerAttributes(
      markup({
        'data-motion-in-view': 'trig-rise',
        'data-motion-in-view-play-when-visible': 'false',
      }),
      nothing,
    );
    expect(read).toEqual({
      inView: { motion: 'trig-rise', playWhenVisible: false },
    });
    const absent = readTriggerAttributes(
      markup({ 'data-motion-in-view': 'trig-rise' }),
      nothing,
    );
    expect(
      (absent?.inView as { playWhenVisible?: unknown }).playWhenVisible,
    ).toBeUndefined();
  });

  it('reads pointer by its area, the word window or a selector, and by its axis', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-pointer': 'trig-tilt',
          'data-motion-pointer-area': 'window',
          'data-motion-pointer-axis': 'y',
        }),
        nothing,
      ),
    ).toEqual({ pointer: { motion: 'trig-tilt', area: 'window', axis: 'y' } });
    const stage = { id: 'stage' } as unknown as Element;
    const read = readTriggerAttributes(
      markup(
        {
          'data-motion-pointer': 'trig-tilt',
          'data-motion-pointer-area': '#stage',
        },
        { querySelector: (selector) => (selector === '#stage' ? stage : null) },
      ),
      nothing,
    );
    expect((read?.pointer as { area?: unknown }).area).toBe(stage);
  });

  it('reads loop with paused, or as its motion alone, which the binder plays', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-loop': 'trig-spin',
          'data-motion-loop-paused': 'false',
        }),
        nothing,
      ),
    ).toEqual({ loop: { motion: 'trig-spin', paused: false } });
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-loop': 'trig-spin' }),
        nothing,
      ),
    ).toEqual({ loop: 'trig-spin' });
  });

  it('reads layout as true when it is bare, and with its options when it has some', () => {
    expect(
      readTriggerAttributes(markup({ 'data-motion-layout': '' }), nothing),
    ).toEqual({ layout: true });
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-layout': '',
          'data-motion-layout-watch': 'wide',
          'data-motion-layout-timing': 'spring.slow.spatial',
          'data-motion-layout-interrupt': 'restart',
        }),
        nothing,
      ),
    ).toEqual({
      layout: {
        watch: 'wide',
        timing: 'spring.slow.spatial',
        interrupt: 'restart',
      },
    });
  });

  it('reads no layout from its options alone', () => {
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-layout-watch': 'wide' }),
        nothing,
      ),
    ).toBeNull();
  });

  it('reads a layout timing that is a spring of the manifest, and reports one that is not', () => {
    const messages: string[] = [];
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-layout': '',
          'data-motion-layout-timing': 'spring.huge',
        }),
        nothing,
        { report: (message) => messages.push(message) },
      ),
    ).toEqual({ layout: true });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-layout-timing="spring.huge"');
  });

  it('reads the app states of an element from its state attributes, and the words of data-motion-state as the states held', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-state': 'open busy',
          'data-motion-state-open': 'trig-half-turn',
          'data-motion-state-busy': 'trig-dim',
        }),
        nothing,
      ),
    ).toEqual({
      states: { open: 'trig-half-turn', busy: 'trig-dim' },
      state: ['open', 'busy'],
    });
  });

  it('reads no app state from data-motion-state without a data-motion-state-(name), nor from one without data-motion-state', () => {
    expect(
      readTriggerAttributes(markup({ 'data-motion-state': 'open' }), nothing),
    ).toBeNull();
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-hover': 'trig-lift',
          'data-motion-state-open': 'trig-half-turn',
        }),
        nothing,
      ),
    ).toEqual({ hover: 'trig-lift' });
  });

  it('reads a target beside a trigger: the step of stagger, the pieces of split, the key of shared', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-split': 'words',
          'data-motion-stagger': 'tight',
          'data-motion-shared': 'cover',
        }),
        nothing,
      ),
    ).toEqual({
      inView: 'trig-rise',
      split: 'words',
      stagger: 'tight',
      shared: 'cover',
    });
  });

  it('reads a target with no trigger as nothing', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-stagger': 'tight',
          'data-motion-split': 'chars',
          'data-motion-shared': 'cover',
        }),
        nothing,
      ),
    ).toBeNull();
  });

  it('reads the origin of a stagger beside its step, as attach takes it', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-stagger': 'tight',
          'data-motion-stagger-origin': 'center',
        }),
        nothing,
      ),
    ).toEqual({
      inView: 'trig-rise',
      stagger: { step: 'tight', origin: 'center' },
    });
  });

  it('reports an origin that is not one of its words, and reads the step alone', () => {
    const messages: string[] = [];
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-stagger': 'tight',
          'data-motion-stagger-origin': 'middle',
        }),
        nothing,
        { report: (message) => messages.push(message) },
      ),
    ).toEqual({ inView: 'trig-rise', stagger: 'tight' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-stagger-origin="middle"');
  });

  it('reads an origin with no step as nothing', () => {
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-stagger-origin': 'last',
        }),
        nothing,
      ),
    ).toEqual({ inView: 'trig-rise' });
  });

  it('reports an option that a target does not take, and ignores it', () => {
    const messages: string[] = [];
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-split': 'words',
          'data-motion-split-speed': 'fast',
        }),
        nothing,
        { report: (message) => messages.push(message) },
      ),
    ).toEqual({ inView: 'trig-rise', split: 'words' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-split-speed');
  });

  it('reports an enumerated word that is not one of its words, once, and applies the default', () => {
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({
        'data-motion-change': 'trig-shake',
        'data-motion-change-interrupt': 'fast',
      }),
      nothing,
      { report: (message) => messages.push(message) },
    );
    expect(read).toEqual({ change: 'trig-shake' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-change-interrupt="fast"');
  });

  it('reports a split or a stagger word that is not one of its words, and reads nothing for it', () => {
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({
        'data-motion-in-view': 'trig-rise',
        'data-motion-split': 'paragraphs',
        'data-motion-stagger': 'huge',
      }),
      nothing,
      { report: (message) => messages.push(message) },
    );
    expect(read).toEqual({ inView: 'trig-rise' });
    expect(messages).toHaveLength(2);
  });

  it('clamps an amount out of 0 to 1 to the nearer end, as attach does, and reports it', () => {
    const messages: string[] = [];
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-in-view-amount': '2',
        }),
        nothing,
        { report: (message) => messages.push(message) },
      ),
    ).toEqual({ inView: { motion: 'trig-rise', amount: 1 } });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-in-view-amount="2"');
  });

  it('reads a negative amount clamped to 0, and an amount that is not a number as the default', () => {
    const messages: string[] = [];
    const report = (message: string) => messages.push(message);
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-in-view-amount': '-0.5',
        }),
        nothing,
        { report },
      ),
    ).toEqual({ inView: { motion: 'trig-rise', amount: 0 } });
    expect(
      readTriggerAttributes(
        markup({
          'data-motion-in-view': 'trig-rise',
          'data-motion-in-view-amount': 'half',
        }),
        nothing,
        { report },
      ),
    ).toEqual({ inView: 'trig-rise' });
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain('data-motion-in-view-amount="-0.5"');
    expect(messages[1]).toContain('data-motion-in-view-amount="half"');
  });

  it('reports a selector that matches nothing, or is invalid, and applies the default', () => {
    const messages: string[] = [];
    const document = {
      querySelector: (selector: string): Element | null => {
        if (selector === '!!') throw new SyntaxError('invalid selector');
        return null;
      },
    };
    const read = readTriggerAttributes(
      markup(
        {
          'data-motion-pointer': 'trig-tilt',
          'data-motion-pointer-area': '#gone',
          'data-motion-in-view': 'trig-rise',
          'data-motion-in-view-root': '!!',
        },
        document,
      ),
      nothing,
      { report: (message) => messages.push(message) },
    );
    expect(read).toEqual({ pointer: 'trig-tilt', inView: 'trig-rise' });
    expect(messages).toHaveLength(2);
  });

  it('reports a boolean that is neither true nor false, and applies the default', () => {
    const messages: string[] = [];
    const read = readTriggerAttributes(
      markup({
        'data-motion-hover': 'trig-lift',
        'data-motion-hover-hold': 'maybe',
      }),
      nothing,
      { report: (message) => messages.push(message) },
    );
    expect(read).toEqual({ hover: 'trig-lift' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('data-motion-hover-hold="maybe"');
  });

  it('does not report a defined trigger whose name starts with a built-in one', () => {
    const messages: string[] = [];
    const lookup: TriggerLookup = (name) =>
      name === 'focus-ring' ? {} : undefined;
    expect(
      readTriggerAttributes(
        markup({ 'data-motion-focus-ring': 'trig-glow' }),
        lookup,
        { report: (message) => messages.push(message) },
      ),
    ).toEqual({ triggers: { 'focus-ring': 'trig-glow' } });
    expect(messages).toEqual([]);
  });
});

describe('BUILT_IN_OPTIONS', () => {
  const kebabCase = (word: string): string =>
    word.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

  it('agrees with BUILT_IN_FACTS: each option of a fact is written in the markup, or is read elsewhere', () => {
    for (const trigger of MARKUP_TRIGGERS) {
      const elsewhere: readonly string[] = MARKUP_ELSEWHERE[trigger] ?? [];
      const written = BUILT_IN_FACTS[trigger].options
        .filter((option) => !elsewhere.includes(option))
        .map(kebabCase);
      expect([...BUILT_IN_OPTIONS[trigger]].sort(), trigger).toEqual(
        written.sort(),
      );
    }
  });
});
