// The judgement of the probe on measures, without a browser. Ported from the lab's probe.test.mjs.
import { describe, expect, it } from 'vitest';
import { applyAccepted } from './accept';
import { createFinding, formatFinding } from './finding';
import {
  analyzePage,
  analyzeStates,
  findingLines,
  minTarget,
  pageFindings,
  type PageMeasures,
  type ProbeFinding,
} from './probe-analysis';
import type { Finding } from './finding';
import type { ViewReading } from './composition-checks';

const lines = (findings: readonly Finding[]): string[] =>
  findings.map(formatFinding);

const controls = {
  checked: 0,
  skipped: 0,
  covered: [
    {
      selector: 'a.cta',
      label: 'Start',
      section: 2,
      by: 'div.overlay',
    },
  ],
  partlyCovered: [],
  sizes: [
    { selector: 'button.x', label: 'Close', section: 3, width: 16, height: 16 },
    { selector: 'button.ok', label: 'Fine', section: 3, width: 40, height: 40 },
  ],
};

const measures: PageMeasures = {
  pageChecks: {
    failures: [
      {
        level: 'FAIL',
        kind: 'header-wraps',
        message: 'page: the header is 120px tall',
      },
    ],
    warnings: [
      { level: 'WARN', kind: 'focus-trap-maybe', message: 'page: "Hi" in h1' },
    ],
  },
  controls,
  coveredText: {
    checked: 40,
    covered: [
      { selector: 'td', text: 'Refunds', section: 4, by: 'div.phone-frame' },
    ],
  },
  focus: [
    {
      order: 1,
      selector: 'a.skip',
      label: 'Skip',
      section: 1,
      visible: true,
      indicator: true,
    },
    {
      order: 2,
      selector: 'a.nav',
      label: 'Docs',
      section: 1,
      visible: true,
      indicator: false,
    },
    {
      order: 3,
      selector: 'a.gone',
      label: '',
      section: null,
      visible: false,
      indicator: true,
    },
  ],
};

describe('minTarget', () => {
  it('is 24 pixels, 48 on a phone', () => {
    expect(minTarget(1440)).toBe(24);
    expect(minTarget(390)).toBe(48);
  });
});

describe('analyzePage', () => {
  it('turns a control partly covered into a WARN covered-control that names the covering element', () => {
    const partly = analyzePage({
      ...measures,
      controls: {
        ...controls,
        covered: [],
        partlyCovered: [
          { selector: 'a.cta', label: 'Start', section: 2, by: 'div.overlay' },
        ],
      },
      width: 1440,
    });
    expect(
      lines(partly.filter((finding) => finding.kind === 'covered-control')),
    ).toEqual([
      'WARN covered-control a.cta "Start" (section 2): partly covered by div.overlay',
    ]);
  });

  it('turns the measures into findings with their level, kind and place', () => {
    expect(lines(analyzePage({ ...measures, width: 1440 }))).toEqual([
      'FAIL header-wraps page: the header is 120px tall',
      'WARN focus-trap-maybe page: "Hi" in h1',
      'FAIL covered-control a.cta "Start" (section 2): covered by div.overlay',
      'FAIL covered-text "Refunds" (section 4): covered by div.phone-frame',
      'FAIL small-control button.x "Close" (section 3): 16x16 (needs 24x24)',
      'WARN focus-indicator a.nav "Docs" (section 1): Tab 2: the focused element looks the same as when not focused',
      'WARN focus-hidden a.gone: Tab 3 lands on an element that is not visible',
    ]);
  });

  it('turns a control painted over content into a WARN overlapping-control that names the control and what it covers', () => {
    const layout = {
      overlappingControls: [
        {
          selector: 'button.icon-button',
          label: 'Pause',
          section: 1,
          covers: 'text "Remboursé en partie"',
        },
      ],
    };
    expect(lines(analyzePage({ layout, width: 1024 }))).toEqual([
      'WARN overlapping-control button.icon-button "Pause" (section 1): covers text "Remboursé en partie"',
    ]);
  });

  it('turns a button label that wraps into a WARN wrapped-label, and a heading over the line limit into a WARN long-heading', () => {
    const layout = {
      wrappedLabels: [
        {
          selector: 'a.button',
          text: 'Ouvrir un compte',
          section: 2,
          lines: 2,
        },
      ],
      longHeadings: [
        {
          selector: 'h1',
          text: 'Tous vos paiements en ligne',
          section: 2,
          lines: 5,
        },
      ],
    };
    expect(lines(analyzePage({ layout, width: 1024 }))).toEqual([
      'WARN wrapped-label "Ouvrir un compte" (section 2): a.button wraps its label over 2 lines',
      'WARN long-heading "Tous vos paiements en ligne" (section 2): h1 wraps over 5 lines (at most 4)',
    ]);
  });

  it('turns a text touching the edge of a box beside it into a WARN text-touching-box that names the box', () => {
    const layout = {
      touchingBox: [{ text: 'Title', box: 'div.bezel', section: 1, gap: 0 }],
    };
    expect(lines(analyzePage({ layout, width: 1024 }))).toEqual([
      'WARN text-touching-box "Title" (section 1): gap 0px to the edge of div.bezel',
    ]);
  });

  it('turns the layout measures into FAIL findings', () => {
    const layout = {
      innerScroll: [
        {
          selector: 'div.rail',
          section: 2,
          scrollWidth: 900,
          clientWidth: 400,
        },
      ],
      wrappedChips: [
        { selector: 'span.chip', text: 'Marketplaces', section: 3, lines: 2 },
      ],
      shortTokens: [{ selector: 'time', text: '14 nov.', section: 3 }],
      touching: [{ first: '$12', second: '/mo', gap: 0, section: 4 }],
    };
    expect(lines(analyzePage({ layout, width: 1440 }))).toEqual([
      'FAIL inner-scroll div.rail (section 2): content hidden in a horizontal scroll area (900px of content in 400px)',
      'FAIL wrapped-chip "Marketplaces" (section 3): span.chip wraps its text over 2 lines',
      'FAIL short-token-break "14 nov." (section 3): a short text broken over two lines in time',
      'FAIL text-touching "$12" / "/mo" (section 4): texts touch (gap 0px)',
    ]);
  });

  it('turns the tab heights and the composition into WARN findings', () => {
    expect(
      lines(
        analyzePage({
          tabHeights: [
            { section: 4, height: 900, tab: 'One' },
            { section: 4, height: 1100, tab: 'Two' },
          ],
          composition: {
            emptyZones: [
              {
                section: 2,
                width: 560,
                height: 280,
                x: 80,
                y: 420,
                nearest: '"Go"',
              },
            ],
            compressedViews: [
              {
                selector: 'div.dashboard',
                section: 2,
                labels: 10,
                wrapped: 4,
                examples: ['Revenue today'],
              },
            ],
          },
          width: 1440,
        }),
      ),
    ).toEqual([
      'WARN tab-height-jump section 4: section 4 height changes by 200px between tabs (One 900px, Two 1100px): the page jumps',
      'WARN empty-zone section 2: empty zone 560x280 at 80,420 beside "Go"',
      'WARN compressed-view div.dashboard (section 2): view div.dashboard is too narrow: 4 of 10 labels wrap ("Revenue today")',
    ]);
  });

  it('turns clipped content, truncated texts and offscreen tabs into findings', () => {
    const layout = {
      clipped: [
        {
          excerpt: 'Revenue',
          section: 3,
          selector: 'div.dashboard',
          by: 120,
          side: 'right' as const,
        },
      ],
      truncated: [
        {
          excerpt: 'A long title',
          section: 2,
          selector: 'p.truncate',
          by: 40,
          side: 'right' as const,
        },
      ],
      offscreenTabs: [
        {
          text: 'Partenaires',
          section: 4,
          outside: 'viewport' as const,
          side: 'right' as const,
          by: 80,
        },
        {
          text: 'Beta',
          section: 4,
          outside: 'tablist' as const,
          side: 'right' as const,
          by: 20,
        },
      ],
    };
    expect(lines(analyzePage({ layout, width: 390 }))).toEqual([
      'FAIL clipped-content "Revenue" (section 3): clipped by div.dashboard by 120px (right)',
      'WARN truncated-text "A long title" (section 2): cut off by p.truncate by 40px (right)',
      'FAIL offscreen-tab "Partenaires" (section 4): outside the viewport by 80px (right)',
      'FAIL offscreen-tab "Beta" (section 4): outside the tablist by 20px (right), and the tablist does not scroll',
    ]);
  });

  it('turns the clip touches, the empty column zones and the first screen into WARN findings, at the widths that have a first screen', () => {
    const findings = analyzePage({
      layout: {
        clipTouching: [
          { text: 'Title', clipper: 'div.field', section: 1, gap: 0 },
        ],
      },
      composition: {
        columnZones: [
          {
            section: 3,
            column: 'div.text',
            width: 355,
            height: 285,
            x: 140,
            y: 1660,
            nearest: '"Trois moyens."',
          },
        ],
      },
      firstScreen: {
        section: 1,
        viewportHeight: 768,
        actions: [
          { selector: 'a.button', label: 'Ouvrir un compte', bottom: 850 },
          { selector: 'a.link', label: 'Voir', bottom: 700 },
        ],
      },
      width: 1024,
    });
    expect(lines(findings)).toEqual([
      'WARN text-touching-clip "Title" (section 1): gap 0px to the cut edge of div.field (clip-path)',
      'WARN empty-zone section 3: empty zone 355x285 at 140,1660 beside "Trois moyens.": the other column of its two-column row ends 285px lower',
      'WARN first-screen-action "Ouvrir un compte" (section 1): ends at y 850, below the first screen (768px high)',
    ]);
    const firstScreen = {
      section: 1,
      viewportHeight: 900,
      actions: [
        { selector: 'a.button', label: 'Ouvrir un compte', bottom: 850 },
      ],
    };
    // At 1440 the same action ends inside the 900px first screen; a width with no usual height has none to judge.
    expect(lines(analyzePage({ firstScreen, width: 1440 }))).toEqual([]);
    expect(lines(analyzePage({ firstScreen, width: 1023 }))).toEqual([]);
  });

  it('flags the controls under the minimum target of the width', () => {
    const small = (width: number): string[] =>
      analyzePage({ controls, width })
        .filter((finding) => finding.kind === 'small-control')
        .map((finding) => finding.message.split(': ')[0]);
    // 16x16 fails at both widths, 40x40 only on a phone.
    expect(small(1440)).toEqual(['button.x "Close" (section 3)']);
    expect(small(390)).toEqual([
      'button.x "Close" (section 3)',
      'button.ok "Fine" (section 3)',
    ]);
  });
});

describe('analyzeStates', () => {
  it('labels the findings of each state, drops those the page already has and warns about the unreachable', () => {
    const smallControl = {
      checked: 1,
      skipped: 0,
      covered: [],
      partlyCovered: [],
      sizes: [
        {
          selector: 'button.x',
          label: 'Close',
          section: 3,
          width: 16,
          height: 16,
        },
      ],
    };
    const overflow: Finding = {
      level: 'FAIL',
      kind: 'overflow',
      message: 'page: the page is 900px wide',
    };
    expect(
      lines(
        analyzeStates(
          {
            controls: smallControl,
            states: [
              {
                label: 'tab Pricing',
                controls: smallControl,
                layout: {
                  innerScroll: [
                    {
                      selector: 'div.rail',
                      section: 2,
                      scrollWidth: 900,
                      clientWidth: 400,
                    },
                  ],
                },
                pageChecks: { failures: [overflow], warnings: [] },
              },
              {
                label: 'expanded Billing',
                pageChecks: { failures: [overflow], warnings: [] },
              },
            ],
            stateSkips: [
              {
                index: 0,
                selected: false,
                kind: 'tab',
                name: 'Hidden',
                unreachable: true,
                reason: 'element is covered',
              },
              {
                index: 1,
                selected: false,
                kind: 'expanded',
                name: 'Link',
                unreachable: false,
                reason: 'did not expand',
              },
            ],
          },
          1440,
        ),
      ),
    ).toEqual([
      'FAIL overflow page (tab Pricing): the page is 900px wide',
      'FAIL inner-scroll div.rail (section 2) (tab Pricing): content hidden in a horizontal scroll area (900px of content in 400px)',
      'WARN state-unreachable "Hidden" (tab): could not be activated: element is covered',
    ]);
  });
});

describe('findingLines', () => {
  it('lists WARN before FAIL, and counts the lines past eight of a kind', () => {
    const findings: ProbeFinding[] = [
      { level: 'WARN', kind: 'fast-motion', message: 'a: x' },
      ...Array.from({ length: 10 }, (_, index) => ({
        level: 'FAIL' as const,
        kind: 'small-control',
        message: 'b' + index + ': y',
      })),
    ];
    const found = findingLines(findings);
    expect(found).toHaveLength(11);
    expect(found[0]).toBe('WARN fast-motion a: x');
    expect(found[1]).toBe(
      'accept: add { "kind": "fast-motion", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    );
    expect(found[2]).toBe('FAIL small-control b0: y');
    expect(found[9]).toBe('FAIL small-control b7: y');
    expect(found[10]).toBe('FAIL small-control 2 more');
  });

  it('caps the lines of a kind separately for each width', () => {
    const findings: ProbeFinding[] = [390, 1024].flatMap((width) =>
      Array.from({ length: 9 }, (_, index) => ({
        level: 'FAIL' as const,
        kind: 'clipped-content',
        message: 'c' + index + ' [' + width + 'px]: z',
        width,
      })),
    );
    const found = findingLines(findings);
    expect(found).toHaveLength(18);
    expect(found[8]).toBe('FAIL clipped-content 1 more [390px]');
    expect(found[17]).toBe('FAIL clipped-content 1 more [1024px]');
  });

  it('prints the see line of a kind after its lines, once for all its widths, and none for an INFO', () => {
    const findings: ProbeFinding[] = [
      { level: 'FAIL', kind: 'contrast', message: 'a [390px]: x', width: 390 },
      { level: 'WARN', kind: 'tab-height-jump', message: 'b: y' },
      {
        level: 'FAIL',
        kind: 'contrast',
        message: 'c [1024px]: z',
        width: 1024,
      },
      { level: 'INFO', kind: 'contrast', message: 'd: w' },
    ];
    expect(findingLines(findings, 'http://docs.example')).toEqual([
      'WARN tab-height-jump b: y',
      'see http://docs.example/components/tabs.md',
      'accept: add { "kind": "tab-height-jump", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
      'FAIL contrast a [390px]: x',
      'FAIL contrast c [1024px]: z',
      'see http://docs.example/theme/colors.md',
    ]);
  });

  it('prints the accept entry of a WARN kind once, for all its widths', () => {
    const lines = findingLines([
      {
        level: 'WARN',
        kind: 'tab-height-jump',
        message: 'a [390px]: x',
        width: 390,
      },
      {
        level: 'WARN',
        kind: 'tab-height-jump',
        message: 'a [1440px]: y',
        width: 1440,
      },
    ]);
    expect(lines.filter((line) => line.startsWith('accept: '))).toEqual([
      'accept: add { "kind": "tab-height-jump", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    ]);
  });

  it('has no see line without a base, as the JSON report lists its lines', () => {
    expect(
      findingLines([
        { level: 'WARN', kind: 'tab-height-jump', message: 'b: y' },
      ]),
    ).toEqual([
      'WARN tab-height-jump b: y',
      'accept: add { "kind": "tab-height-jump", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    ]);
  });

  it('lists an accepted finding first, as an INFO accepted line, and no other INFO finding', () => {
    const judged = applyAccepted(
      [
        createFinding(
          'WARN',
          'long-heading',
          '"Title" (section 1)',
          'h1 wraps over 5 lines (at most 4)',
        ),
        createFinding(
          'WARN',
          'wrapped-label',
          '"Ouvrir" (section 2)',
          'wraps over 2 lines',
        ),
        createFinding('INFO', 'theme-palette', 'brand', 'harmonised'),
      ],
      [{ kind: 'long-heading', reason: 'titles run long' }],
    );
    expect(findingLines(judged)).toEqual([
      'INFO accepted long-heading "Title" (section 1): titles run long',
      'WARN wrapped-label "Ouvrir" (section 2): wraps over 2 lines',
      'accept: add { "kind": "wrapped-label", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    ]);
  });

  it('prints the motion-planned-seen and scrub-not-checked INFO findings, and no other INFO finding', () => {
    expect(
      findingLines([
        {
          level: 'INFO',
          kind: 'motion-planned-seen',
          message: 'section 1: the plan says loop seen: 1 element',
        },
        {
          level: 'INFO',
          kind: 'scrub-not-checked',
          message:
            'section 1: the plan says scrub: 1 scroll-driven animation follows div.rail, which the probe does not scroll: not checked',
        },
        { level: 'INFO', kind: 'k', message: 'w: d' },
      ]),
    ).toEqual([
      'INFO motion-planned-seen section 1: the plan says loop seen: 1 element',
      'INFO scrub-not-checked section 1: the plan says scrub: 1 scroll-driven animation follows div.rail, which the probe does not scroll: not checked',
    ]);
  });

  it('leaves out the INFO findings', () => {
    expect(
      findingLines([{ level: 'INFO', kind: 'k', message: 'w: d' }]),
    ).toEqual([]);
  });
});

describe('findingLines: the least severe first, the FAIL lines last', () => {
  it('prints the accepted lines, then the WARN lines, then the FAIL lines', () => {
    const found = findingLines([
      createFinding('FAIL', 'contrast', 'page', 'too low'),
      createFinding('WARN', 'overlapping-control', 'button "A"', 'covers b'),
      ...applyAccepted(
        [
          createFinding(
            'WARN',
            'wrapped-label',
            '"Ouvrir" (section 1)',
            'wraps',
          ),
        ],
        [{ kind: 'wrapped-label', reason: 'by design' }],
      ),
    ]);
    const at = (prefix: string) =>
      found.findIndex((line) => line.startsWith(prefix));
    expect(at('INFO accepted')).toBeGreaterThan(-1);
    expect(at('INFO accepted')).toBeLessThan(at('WARN overlapping-control'));
    expect(at('WARN overlapping-control')).toBeLessThan(at('FAIL contrast'));
  });
});

describe('pageFindings', () => {
  const cards = (count: number): ViewReading[] =>
    Array.from({ length: count }, (_, index) => ({
      selector: 'div.card',
      section: index + 1,
      picture: false,
    }));

  it('raises views-alike once, at the first width that raises it, and names no width', () => {
    expect(
      lines(
        pageFindings([
          { composition: { views: [] } },
          { composition: { views: cards(4) } },
          { composition: { views: cards(5) } },
        ]),
      ),
    ).toEqual([
      'WARN views-alike page: 4 of the 4 views are panels of text (the first: div.card, section 1), none holds a picture, a drawing or a chart',
    ]);
  });

  it('raises nothing when no width reads alike views', () => {
    expect(
      pageFindings([
        { composition: { views: cards(3) } },
        { composition: null },
        {},
      ]),
    ).toEqual([]);
  });
});
