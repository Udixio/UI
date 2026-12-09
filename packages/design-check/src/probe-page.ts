// What probe and shot ask of a page, in the page. installProbe is serialised and sent to the page with
// page.addInitScript, so it runs before the page's scripts on every load and is self-contained: it defines
// window.__probe, whose methods the Node side calls with page.evaluate. The motion sampler starts at document
// start, so it sees the animations of the first second of a load. The Node side (probe.ts) decides what is a finding.

/** What installProbe is given: the sampling interval and duration, the track limit and the top-level section selector. */
export interface ProbeOptions {
  intervalMs: number;
  maxSampleMs: number;
  trackLimit: number;
  sectionSelector: string;
}

/** The scope of a query: a 1-based number among the top-level sections, a CSS selector, or none for the whole page. */
export type ScopeSpec = number | string | null | undefined;

export interface PageSize {
  height: number;
  width: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface Background {
  colour: string;
  image: boolean;
}

export interface Heading {
  tag: string;
  text: string;
  fontSize: string;
  fontWeight: string;
}

export interface SectionInfo {
  index: number;
  selector: string;
  box: { x: number; y: number; width: number; height: number };
  background: Background;
  headings: Heading[];
}

export interface ControlEntry {
  selector: string;
  label: string;
  section: number | null;
}

export interface ControlSize extends ControlEntry {
  width: number;
  height: number;
}

export interface CoveredControl extends ControlEntry {
  by: string;
}

export interface ControlsReport {
  checked: number;
  covered: CoveredControl[];
  /** Controls whose centre is free but that something covers across them. */
  partlyCovered: CoveredControl[];
  sizes: ControlSize[];
  skipped: number;
}

export interface CoveredTextEntry {
  selector: string;
  text: string;
  section: number | null;
  by: string;
}

export interface CoveredTextReport {
  checked: number;
  covered: CoveredTextEntry[];
}

export interface FocusInfo {
  key: number;
  selector: string;
  label: string;
  visible: boolean;
  section: number | null;
}

/** The timeline an animation runs on: the document's clock, a scroll or a view timeline (a scrub), none, or another kind. */
export type TimelineKind = 'document' | 'scroll' | 'view' | 'none' | 'other';

/** A span of the sampler's clock, in ms: the first and the last sample of a run of samples in which something held. */
export type Span = [number, number];

export interface AnimationInfo {
  type: string;
  name: string;
  selector: string;
  duration: number | 'auto';
  delay: number | undefined;
  iterations: number | 'infinite' | undefined;
  direction: string | undefined;
  fill: string | undefined;
  easing: string | undefined;
  /** The timeline it runs on (see TimelineKind). */
  timeline: TimelineKind;
  /**
   * Whether it changes something: a duration, and either one keyframe (its other end is the element's own value, which
   * is implicit) or keyframes whose values are not all the same.
   */
  changes: boolean;
  properties: string[];
  keyframes: string[];
}

/**
 * What a scroll or view timeline follows, and how the progress of its animation moved. The sampler reads the progress at
 * each sample: a number widens the range it took, and a change between null (no active phase) and a number is noted when the
 * window was scrolled from the sample the run began at (see recordProgress in installProbe). Whether the animation advanced
 * is judged in probe-scrub.ts.
 */
export interface ScrubReading {
  /** The lowest and the highest progress read; null when no sample read a number. */
  progressRange: [number, number] | null;
  /**
   * Whether the progress went between null and a number between two samples taken at different window scroll positions: the
   * scroll brought the animation into its active phase, or out of it (see recordProgress in installProbe).
   */
  toggledWhileScrolled: boolean;
  /** The description of the element the timeline follows (the selector the sampler uses), or "nothing" when it follows none. */
  source: string;
  /** The DOM path of that element (see MotionTrack.path); '' when it follows none. */
  sourcePath: string;
  /** Whether that element is the document's scroller: the one the window's scroll moves. */
  documentScroller: boolean;
  /** Whether that element clips on the timeline's axis (its overflow there is hidden): nobody scrolls such a box, yet it is the timeline's scroller. */
  sourceClips: boolean;
  /**
   * Whether the visitor can scroll that element: its overflow on the timeline's axis is auto or scroll, whether or not its
   * content overflows its box. The document's scroller counts when the page is larger than the window there (see installProbe).
   */
  visitorScrolls: boolean;
}

// The timeline of an animation, as a scroll or a view timeline has it: a source element and an axis. The DOM typings have no
// interface for either timeline.
interface ScrollSource {
  readonly source: Element | null;
  readonly axis: string;
}

export interface AnimationEntry extends AnimationInfo {
  section: number | null;
  firstSeen: number;
  /** Whether the sampler saw it running at a sample: a loop paused later, out of view, was running then. */
  seenRunning: boolean;
  state: string;
  live: boolean;
  /** Whether its element has a box now: one under display: none has none, so the animation moves nothing that shows. */
  boxed: boolean;
  remaining: number | null;
  /** The DOM path of the element it targets (see MotionTrack.path); '' when it has no target. */
  path: string;
  /** The spans it ran in while its element's box met the viewport. */
  inView: Span[];
  /** The spans it ran in while its element's box was entirely outside the viewport. */
  offscreen: Span[];
  /** What a scroll or view timeline follows and how its progress moved (see ScrubReading); null on any other timeline. */
  scrub: ScrubReading | null;
}

/** One sample of a tracked element: time, centre x and y, width, height, opacity and transform. */
export type TrackSample = [
  number,
  number,
  number,
  number,
  number,
  number,
  string,
];

export interface MotionTrack {
  selector: string;
  /** The DOM path of the element: each element from the root down, its tag and its place among its siblings (see pathOf). */
  path: string;
  section: number | null;
  series: TrackSample[];
  /** Whether an animation of the element changes something: only those elements are traced. */
  changing: boolean;
}

export interface MotionReport {
  animations: AnimationEntry[];
  tracks: MotionTrack[];
  now: number;
  /** When the window first moved from where it was when the sampler started; null while it has not moved. */
  scrolledAt: number | null;
  /** The layout shifts the browser reported, in order (see installProbe). */
  layoutShifts: LayoutShift[];
  /** Where each element that a shift moved is now, in page pixels, keyed by its path. */
  shiftedAt: Record<string, [number, number]>;
}

/** One element that a layout shift moved: its path, its section, and its left and top before the shift (page pixels). */
export interface ShiftSource {
  path: string;
  section: number | null;
  before: [number, number];
}

/** An animation in its active phase when a layout shift happened: the path of its element, and whether that element is in the flow of the layout. */
export interface ActiveAnimation {
  path: string;
  inFlow: boolean;
}

/** A layout shift the browser reported that no input caused: its time, the animations in their active phase then, and what moved. */
export interface LayoutShift {
  at: number;
  active: ActiveAnimation[];
  sources: ShiftSource[];
}

// The Layout Instability entry of the browser, as the DOM typings do not give it.
interface LayoutShiftEntry extends PerformanceEntry {
  hadRecentInput: boolean;
  sources: ReadonlyArray<{
    node: Node | null;
    previousRect: DOMRectReadOnly;
    currentRect: DOMRectReadOnly;
  }>;
}

/**
 * Which element is at a path, as a second load can tell it: its tag, the start of its text, and what it holds as content
 * (see identityOf in installProbe).
 */
export interface ElementIdentity {
  tag: string;
  text: string;
  /** An image (img, picture, video, svg, canvas or role img) in it or below it, outside any aria-hidden subtree. */
  image: boolean;
  /** A control (a link, a button, a form field, a tabindex or a control role) in it or below it. */
  control: boolean;
  /** In an aria-hidden="true" subtree, itself included. */
  ariaHidden: boolean;
}

/** What an element at a path is at a read: why it is hidden (null when it shows), and which element it is. */
export interface PathReading {
  hidden: string | null;
  element: ElementIdentity;
}

/** The readings of the paths that were read, keyed by path: a path that finds no element is left out. */
export type PathReadings = Record<string, PathReading>;

/** The readings of the elements that the animations change, at the end of the normal pass and at the end of the reduced one. */
export interface Visibility {
  revealed: PathReadings;
  reduced: PathReadings;
}

/** The methods installProbe assigns to window.__probe. */
export interface PageProbe {
  /** Waits for the frames, then for the animations running on the focused element or its ancestors to end, for at most capMs. */
  settleFocus(frames: number, capMs: number): Promise<void>;
  /** Waits, for at most capMs, for the finite animations of the elements at these paths, and of their ancestors, to end. */
  settleVisibility(paths: string[], capMs: number): Promise<void>;
  /** What each element at these paths is now: why it is hidden, or null when it shows, and which element it is (see visibilityOf in installProbe). */
  visibilityOf(paths: string[]): PathReadings;
  describe(element: Element): string;
  scopeRoot(spec: ScopeSpec): Element | null;
  sectionOf(element: Element): number | null;
  /** Whether the page declares an element decorative: see declaredDecorative in installProbe. */
  declaredDecorative(element: Element): boolean;
  sections(scopeSpec: ScopeSpec): SectionInfo[];
  pageSize(): PageSize;
  controls(scopeSpec: ScopeSpec): ControlsReport;
  coveredText(scopeSpec: ScopeSpec): CoveredTextReport;
  freezeTransitions(on: boolean): void;
  focusInfo(): FocusInfo | null;
  focusIndicatorShown(): boolean;
  motionReport(scopeSpec: ScopeSpec): MotionReport;
  holdSampling(on: boolean): void;
}

/** The window once installProbe has run. */
export type ProbeWindow = Window & { __probe?: PageProbe };

/** The properties that label() reads: form controls have them, other elements do not. */
interface LabelledElement extends Element {
  innerText?: string;
  value?: string;
  labels?: NodeListOf<HTMLLabelElement> | null;
}

interface ScrollArea {
  node: Element;
  left: number;
  top: number;
}

interface ScrollPositions {
  areas: ScrollArea[];
  left: number;
  top: number;
}

interface TrackedAnimation {
  info: AnimationInfo;
  firstSeen: number;
  seenRunning: boolean;
  path: string;
  inView: Span[];
  offscreen: Span[];
  /** Whether the last sample was in the span of each kind: a sample that continues it extends it. */
  inViewOpen: boolean;
  offscreenOpen: boolean;
  /** The lowest and the highest progress read at the samples, when it is a scroll or a view timeline (see ScrubReading). */
  progressLow: number | null;
  progressHigh: number | null;
  /** Whether the progress toggled between null and a number while the window scrolled (see ScrubReading). */
  toggledWhileScrolled: boolean;
  /** Whether the progress was null over the run of samples read last (null before the first read): see recordProgress. */
  runNull: boolean | null;
  /** The window scroll position at the first sample of that run. */
  runScroll: [number, number];
}

interface Track {
  selector: string;
  path: string;
  series: TrackSample[];
  changing: boolean;
}

export function installProbe({
  intervalMs,
  maxSampleMs,
  trackLimit,
  sectionSelector,
}: ProbeOptions): void {
  if ((window as ProbeWindow).__probe) return;
  const probe = {} as PageProbe;
  (window as ProbeWindow).__probe = probe;
  const MAX_HEADINGS = 4;
  const IDENTITY_TEXT_CHARS = 40;
  const round = (value: number): number => Math.round(value * 10) / 10;
  const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

  const describe = (element: Element): string => {
    const id = element.id ? '#' + element.id : '';
    const classes = [...element.classList]
      .slice(0, 2)
      .map((name) => '.' + name);
    return element.tagName.toLowerCase() + id + classes.join('');
  };
  probe.describe = describe;

  // The element at a path, or null when there is none: a path that is not a valid selector (a tag such as "o:p") finds none.
  const elementAt = (path: string): Element | null => {
    try {
      return document.querySelector(path);
    } catch {
      return null;
    }
  };

  // The DOM path of an element: from the root down, each element's tag and its place among its siblings, joined by ' > '.
  // It is a CSS selector that finds the element again in another load of the same page.
  const pathOf = (element: Element): string => {
    const segments: string[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) {
      const parent = node.parentElement;
      const place = parent
        ? Array.prototype.indexOf.call(parent.children, node) + 1
        : 0;
      segments.unshift(
        node.tagName.toLowerCase() +
          (place > 0 ? ':nth-child(' + place + ')' : ''),
      );
    }
    return segments.join(' > ');
  };

  // The name a control shows or announces.
  const label = (element: LabelledElement): string => {
    const labelledby = (element.getAttribute('aria-labelledby') || '')
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ');
    return clean(
      element.getAttribute('aria-label') ||
        labelledby ||
        element.innerText ||
        element.labels?.[0]?.innerText ||
        element.getAttribute('alt') ||
        element.value ||
        element.getAttribute('title') ||
        element.getAttribute('placeholder') ||
        element.querySelector?.('img[alt]')?.getAttribute('alt') ||
        '',
    ).slice(0, 40);
  };

  const visible = (element: Element): boolean => {
    if (
      !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
      return false;
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };

  // Any CSS colour (rgb, oklch, color-mix, ...) as [r, g, b, a], through a canvas pixel.
  const colours = new Map<string, number[]>();
  let context: CanvasRenderingContext2D | null = null;
  const pixelContext = (): CanvasRenderingContext2D => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No 2D canvas context to read colours with.');
    return ctx;
  };
  const parse = (css: string): number[] => {
    let colour = colours.get(css);
    if (!colour) {
      context ??= pixelContext();
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#000';
      context.fillStyle = css;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      colour = [r, g, b, a / 255];
      colours.set(css, colour);
    }
    return colour;
  };
  const over = (top: number[], bottom: number[]): number[] => {
    const alpha = top[3] + bottom[3] * (1 - top[3]);
    if (alpha === 0) return [0, 0, 0, 0];
    return [0, 1, 2]
      .map(
        (i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / alpha,
      )
      .concat(alpha);
  };
  const hex = ([r, g, b]: number[]): string =>
    '#' +
    [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  // The colour behind an element: its own background and its ancestors' down to the first opaque one, over white.
  // image is true when a background image or gradient is on the way.
  const effectiveBackground = (element: Element): Background => {
    const layers: number[][] = [];
    let image = false;
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== 'none') image = true;
      const colour = parse(style.backgroundColor);
      if (colour[3] > 0) {
        layers.push(colour);
        if (colour[3] >= 0.999) break;
      }
    }
    let result = [255, 255, 255, 1];
    for (const layer of layers.reverse()) result = over(layer, result);
    return { colour: hex(result), image };
  };

  // The top-level header, section and footer elements that have a size; with none, the children of main or body.
  const topLevel = (): Element[] => {
    const sized = (element: Element): boolean => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const found = [...document.querySelectorAll(sectionSelector)].filter(
      (element) =>
        !element.parentElement?.closest(sectionSelector) && sized(element),
    );
    if (found.length > 0) return found;
    const parent = document.querySelector('main') ?? document.body;
    return [...parent.children].filter(
      (element) =>
        !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(
          element.tagName,
        ) && sized(element),
    );
  };

  // The element a --section value names: a 1-based index among the top-level sections, or a CSS selector.
  probe.scopeRoot = (spec) => {
    if (spec === null || spec === undefined) return null;
    if (typeof spec === 'number') return topLevel()[spec - 1] ?? null;
    return document.querySelector(spec);
  };

  const sectionIndexOf = (
    sections: Element[],
    element: Element,
  ): number | null => {
    const index = sections.findIndex((section) => section.contains(element));
    return index < 0 ? null : index + 1;
  };
  // The number of the top-level section that holds an element, null when none does.
  probe.sectionOf = (element) => sectionIndexOf(topLevel(), element);

  // The top-level sections with their index among all of them; with a scope, only those that hold it or are inside it.
  probe.sections = (scopeSpec) => {
    const scope = probe.scopeRoot(scopeSpec);
    return topLevel().flatMap((element, index): SectionInfo[] => {
      if (scope && !element.contains(scope) && !scope.contains(element))
        return [];
      const box = element.getBoundingClientRect();
      const headings = [
        ...element.querySelectorAll<HTMLElement>(
          'h1, h2, h3, h4, h5, h6, [role="heading"]',
        ),
      ]
        .filter(visible)
        .slice(0, MAX_HEADINGS)
        .map((heading): Heading => {
          const style = getComputedStyle(heading);
          return {
            tag: heading.tagName.toLowerCase(),
            text: clean(heading.innerText).slice(0, 80),
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
          };
        });
      return [
        {
          index: index + 1,
          selector: describe(element),
          box: {
            x: Math.round(box.left + scrollX),
            y: Math.round(box.top + scrollY),
            width: Math.round(box.width),
            height: Math.round(box.height),
          },
          background: effectiveBackground(element),
          headings,
        },
      ];
    });
  };

  probe.pageSize = () => ({
    height: document.documentElement.scrollHeight,
    width: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
    viewportHeight: window.innerHeight,
  });

  // The scroll position of the window and of each ancestor of a control: controls() scrolls the control into view,
  // and puts these back once the control is measured, so the checks read the page as the user left it.
  const scrollPositions = (control: Element): ScrollPositions => {
    const areas: ScrollArea[] = [];
    for (
      let node = control.parentElement;
      node && node !== document.documentElement;
      node = node.parentElement
    )
      areas.push({ node, left: node.scrollLeft, top: node.scrollTop });
    return { areas, left: window.scrollX, top: window.scrollY };
  };
  const restoreScrollPositions = ({ areas, left, top }: ScrollPositions) => {
    for (const area of areas)
      area.node.scrollTo({
        left: area.left,
        top: area.top,
        behavior: 'instant',
      });
    window.scrollTo({ left, top, behavior: 'instant' });
  };

  // Each visible control (inside the scope, all the page without one) scrolled to the middle of the viewport:
  // what is at its centre, and its size. Leaves the page and its scrolling areas as they were.
  // The fractions of a control's box the points across it are read at: the middle first (the centre), then the grid.
  const COVER_FRACTIONS = [0.5, 0.25, 0.75];
  const coverPoints = (box: DOMRect): { x: number; y: number }[] =>
    COVER_FRACTIONS.flatMap((fy) =>
      COVER_FRACTIONS.map((fx) => ({
        x: box.left + box.width * fx,
        y: box.top + box.height * fy,
      })),
    );
  const inView = (point: { x: number; y: number }): boolean =>
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < innerWidth &&
    point.y < innerHeight;
  // What is on top at a point of a control, unless it is the control, one of its parts or its label (a custom checkbox
  // is reached), or an ancestor: an ancestor is what answers where a clip of the control hides it, and is no cover.
  const coveringAt = (
    control: LabelledElement,
    point: { x: number; y: number },
  ): Element | null => {
    const hit = document.elementFromPoint(point.x, point.y);
    if (
      !hit ||
      hit === control ||
      control.contains(hit) ||
      hit.contains(control)
    )
      return null;
    if (
      control.labels &&
      [...control.labels].some((label) => label.contains(hit))
    )
      return null;
    return hit;
  };
  const mostFrequent = (counts: Map<Element, number>): Element | null => {
    let best: Element | null = null;
    let bestCount = 0;
    for (const [element, count] of counts)
      if (count > bestCount) {
        best = element;
        bestCount = count;
      }
    return best;
  };

  probe.controls = (scopeSpec) => {
    const scope: ParentNode = probe.scopeRoot(scopeSpec) ?? document;
    const sections = topLevel();
    const found: ControlsReport = {
      checked: 0,
      covered: [],
      partlyCovered: [],
      sizes: [],
      skipped: 0,
    };
    const controls = scope.querySelectorAll<LabelledElement>(
      'a[href], button, input:not([type="hidden"]), [role="button"]',
    );
    for (const control of controls) {
      if (control.closest('[inert]')) continue;
      if (!visible(control)) {
        found.skipped++;
        continue;
      }
      const style = getComputedStyle(control);
      if (style.pointerEvents === 'none') continue;
      const scrolled = scrollPositions(control);
      try {
        control.scrollIntoView({
          block: 'center',
          inline: 'center',
          behavior: 'instant',
        });
        const box = control.getBoundingClientRect();
        // Visually hidden (sr-only, a skip link until it is focused): not a control a pointer reaches.
        if (box.width <= 1 && box.height <= 1) {
          found.skipped++;
          continue;
        }
        found.checked++;
        const where = sectionIndexOf(sections, control);
        const entry: ControlEntry = {
          selector: describe(control),
          label: label(control),
          section: where,
        };
        // An inline link inside a sentence is exempt from the minimum size.
        if (style.display !== 'inline')
          found.sizes.push({
            ...entry,
            width: Math.round(box.width),
            height: Math.round(box.height),
          });
        // The centre is read first: what is on top there covers the control. Points across the box that something
        // covers make it partly covered, by the element over most of them.
        const centre = {
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
        };
        if (!inView(centre)) continue;
        const covering = coveringAt(control, centre);
        if (covering) {
          found.covered.push({ ...entry, by: describe(covering) });
          continue;
        }
        const over = new Map<Element, number>();
        for (const point of coverPoints(box).slice(1)) {
          if (!inView(point)) continue;
          const element = coveringAt(control, point);
          if (element) over.set(element, (over.get(element) ?? 0) + 1);
        }
        const most = mostFrequent(over);
        if (most) found.partlyCovered.push({ ...entry, by: describe(most) });
      } finally {
        restoreScrollPositions(scrolled);
      }
    }
    return found;
  };

  // ----- Text covered by another element.
  // How much of a box a text must keep for another element to count as painting over it.
  const TEXT_SAMPLE_FRACTIONS = [0.1, 0.3, 0.5, 0.7, 0.9];
  const MAX_LINES_PER_TEXT = 8;
  const MIN_OPAQUE_ALPHA = 0.9;
  const MIN_VISIBLE_OPACITY = 0.5;
  const EXCERPT_LENGTH = 60;
  const SKIPPED_TEXT_PARENTS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEMPLATE',
  ]);
  const REPLACED = new Set([
    'IMG',
    'VIDEO',
    'CANVAS',
    'IFRAME',
    'OBJECT',
    'EMBED',
  ]);
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

  const opacityOf = (element: Element): number => {
    let opacity = 1;
    for (let node: Element | null = element; node; node = node.parentElement)
      opacity *= Number(getComputedStyle(node).opacity);
    return opacity;
  };

  // The box of a rectangle left after the overflow clipping of the ancestors of an element.
  const clipped = (rect: DOMRect, element: Element) => {
    let { left, top, right, bottom } = rect;
    for (let node = element.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.overflowX === 'visible' && style.overflowY === 'visible')
        continue;
      const box = node.getBoundingClientRect();
      if (style.overflowX !== 'visible') {
        left = Math.max(left, box.left);
        right = Math.min(right, box.right);
      }
      if (style.overflowY !== 'visible') {
        top = Math.max(top, box.top);
        bottom = Math.min(bottom, box.bottom);
      }
    }
    return { left, top, right, bottom };
  };

  // Whether an element in the stack at a point paints something that hides the text under it: a flat background
  // that is nearly opaque, an image, a video, a canvas, a shape of an SVG, or a gradient (unless it is a
  // decorative glow: aria-hidden or letting the pointer through).
  const paintsOver = (
    element: Element,
    noPointer: WeakSet<Element>,
  ): boolean => {
    if (opacityOf(element) < MIN_VISIBLE_OPACITY) return false;
    const style = getComputedStyle(element);
    if (REPLACED.has(element.tagName)) return true;
    if (element.namespaceURI === SVG_NAMESPACE)
      return (
        element.tagName.toLowerCase() !== 'svg' &&
        element.tagName.toLowerCase() !== 'g' &&
        style.fill !== 'none' &&
        Number(style.fillOpacity) >= MIN_VISIBLE_OPACITY
      );
    if (parse(style.backgroundColor)[3] >= MIN_OPAQUE_ALPHA) return true;
    if (style.backgroundImage === 'none') return false;
    if (style.backgroundImage.includes('url(')) return true;
    return !noPointer.has(element) && !element.closest('[aria-hidden="true"]');
  };

  // Each visible text (inside the scope, all the page without one) is sampled at five points along the middle of
  // each line, scrolled to the middle of the viewport: the elements in the stack above the text's own element
  // that paint over it. Elements that let the pointer through are included, which elementFromPoint would skip.
  // Text inside the covering element, in an aria-hidden or inert subtree, invisible or clipped is not reported.
  // Leaves the page at its top.
  probe.coveredText = (scopeSpec) => {
    const scope = probe.scopeRoot(scopeSpec) ?? document.body;
    const sections = topLevel();
    const noPointer = new WeakSet<Element>();
    for (const element of document.querySelectorAll('*'))
      if (getComputedStyle(element).pointerEvents === 'none')
        noPointer.add(element);
    const reach = document.createElement('style');
    reach.textContent =
      '*, *::before, *::after { pointer-events: auto !important; }';
    document.head.append(reach);
    const found: CoveredTextReport = { checked: 0, covered: [] };
    const reported = new Set<Element>();
    try {
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement;
        const text = clean(node.textContent ?? '');
        if (!element || !text || reported.has(element)) continue;
        if (SKIPPED_TEXT_PARENTS.has(element.tagName)) continue;
        if (element.closest('[aria-hidden="true"], [inert]')) continue;
        if (!visible(element)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const bounds = range.getBoundingClientRect();
        if (bounds.width < 1 || bounds.height < 1) continue;
        if (bounds.top < 0 || bounds.bottom > innerHeight)
          window.scrollBy(0, bounds.top + bounds.height / 2 - innerHeight / 2);
        found.checked++;
        const lines = [...range.getClientRects()]
          .filter((rect) => rect.width >= 1 && rect.height >= 1)
          .slice(0, MAX_LINES_PER_TEXT);
        let covering: Element | undefined;
        for (const line of lines) {
          const box = clipped(line, element);
          const y = line.top + line.height / 2;
          for (const fraction of TEXT_SAMPLE_FRACTIONS) {
            const x = line.left + line.width * fraction;
            if (
              x < box.left ||
              x > box.right ||
              y < box.top ||
              y > box.bottom ||
              x < 0 ||
              y < 0 ||
              x >= innerWidth ||
              y >= innerHeight
            )
              continue;
            const stack = document.elementsFromPoint(x, y);
            const layer = stack.findIndex(
              (hit) => hit === element || element.contains(hit),
            );
            if (layer < 0) continue;
            covering = stack
              .slice(0, layer)
              .find((hit) => paintsOver(hit, noPointer));
            if (covering) break;
          }
          if (covering) break;
        }
        if (!covering) continue;
        reported.add(element);
        found.covered.push({
          selector: describe(element),
          text: text.slice(0, EXCERPT_LENGTH),
          section: sectionIndexOf(sections, element),
          by: describe(covering),
        });
      }
    } finally {
      reach.remove();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    return found;
  };

  // ----- Focus order.
  const FOCUS_PROPERTIES = [
    'outlineStyle',
    'outlineWidth',
    'outlineColor',
    'boxShadow',
    'backgroundColor',
    'color',
    'borderColor',
    'textDecorationLine',
    'transform',
    'filter',
  ] as const;
  const signature = (element: Element): string => {
    const style = getComputedStyle(element);
    return FOCUS_PROPERTIES.map((name) => style[name]).join('|');
  };
  let freezeStyle: HTMLStyleElement | null = null;
  // Transitions off, so that a focused element's style is its final one at once.
  probe.freezeTransitions = (on) => {
    freezeStyle?.remove();
    freezeStyle = null;
    if (!on) return;
    freezeStyle = document.createElement('style');
    freezeStyle.textContent =
      '*, *::before, *::after { transition: none !important; }';
    document.head.append(freezeStyle);
  };
  const elementIds = new WeakMap<Element, number>();
  let nextElementId = 1;
  probe.focusInfo = () => {
    const element = document.activeElement;
    if (
      !element ||
      element === document.body ||
      element === document.documentElement
    )
      return null;
    const sections = topLevel();
    let key = elementIds.get(element);
    if (key === undefined) {
      key = nextElementId++;
      elementIds.set(element, key);
    }
    return {
      key,
      selector: describe(element),
      label: label(element),
      visible: visible(element),
      section: sectionIndexOf(sections, element),
    };
  };
  // Whether the focused element looks different focused and not (and puts the focus back).
  probe.focusIndicatorShown = () => {
    const element = document.activeElement as HTMLElement;
    const focused = signature(element);
    element.blur();
    const blurred = signature(element);
    const focusOptions = { focusVisible: true, preventScroll: true };
    element.focus(focusOptions);
    return focused !== blurred;
  };

  // ----- Motion: every animation seen, and the box, opacity and transform of the elements they target.
  const animations = new Map<Animation, TrackedAnimation>();
  const tracks = new Map<Element, Track>();
  // Whether the sampler stays on past maxSampleMs: see holdSampling.
  let held = false;
  const targetOf = (animation: Animation) =>
    (animation.effect as KeyframeEffect | null)?.target;
  // The timelines by the name of their class: the document's clock, a scroll or a view timeline (a scrub).
  const TIMELINE_KINDS: Partial<Record<string, TimelineKind>> = {
    DocumentTimeline: 'document',
    ScrollTimeline: 'scroll',
    ViewTimeline: 'view',
  };
  const timelineKind = (animation: Animation): TimelineKind => {
    const timeline = animation.timeline;
    if (!timeline) return 'none';
    return TIMELINE_KINDS[timeline.constructor.name] ?? 'other';
  };
  const describeAnimation = (animation: Animation): AnimationInfo => {
    const effect = animation.effect as KeyframeEffect;
    const timing = effect.getComputedTiming();
    const frames = effect.getKeyframes();
    const properties = new Map<string, string[]>();
    for (const frame of frames)
      for (const [name, value] of Object.entries(frame)) {
        if (['offset', 'computedOffset', 'easing', 'composite'].includes(name))
          continue;
        if (!properties.has(name)) properties.set(name, []);
        properties.get(name)?.push(String(value));
      }
    const target = effect.target;
    const frameEasing = frames.find(
      (frame) => frame.easing !== 'linear',
    )?.easing;
    const named = animation as Partial<CSSAnimation & CSSTransition>;
    return {
      type: animation.constructor.name,
      name: named.animationName ?? named.transitionProperty ?? '',
      selector: target ? describe(target) : '(no target)',
      duration: typeof timing.duration === 'number' ? timing.duration : 'auto',
      delay: timing.delay,
      iterations:
        timing.iterations === Infinity ? 'infinite' : timing.iterations,
      direction: timing.direction,
      fill: timing.fill,
      easing:
        timing.easing !== 'linear' || !frameEasing
          ? timing.easing
          : frameEasing,
      timeline: timelineKind(animation),
      // One keyframe has an implicit other end, the element's own value: it changes something when it runs.
      changes:
        timing.duration !== 0 &&
        (frames.length === 1 ||
          [...properties.values()].some((values) => new Set(values).size > 1)),
      properties: [...properties.keys()],
      keyframes: [...properties].map(([name, values]) =>
        values.length > 1
          ? name + ' ' + values[0] + ' -> ' + String(values.at(-1))
          : name,
      ),
    };
  };
  // The scroll position when the sampler started, and when the window first moved from it (see motionReport).
  const startX = scrollX;
  const startY = scrollY;
  let scrolledAt: number | null = null;
  // Extends the last span of a kind while the previous sample was in it too, else starts a span at this sample.
  const extend = (spans: Span[], open: boolean, at: number): void => {
    if (open) spans[spans.length - 1][1] = at;
    else spans.push([at, at]);
  };
  // Where the element of a running animation is at a sample: in the viewport (it meets it), or entirely out of it.
  const placeSample = (
    entry: TrackedAnimation,
    element: Element,
    at: number,
  ): void => {
    // An element with no box (display none) is neither in the viewport nor out of it: no stretch is open while it has none.
    if (element.getClientRects().length === 0) {
      entry.inViewOpen = false;
      entry.offscreenOpen = false;
      return;
    }
    const box = element.getBoundingClientRect();
    const met =
      box.right > 0 &&
      box.bottom > 0 &&
      box.left < innerWidth &&
      box.top < innerHeight;
    if (met) {
      extend(entry.inView, entry.inViewOpen, at);
      entry.inViewOpen = true;
      entry.offscreenOpen = false;
    } else {
      extend(entry.offscreen, entry.offscreenOpen, at);
      entry.offscreenOpen = true;
      entry.inViewOpen = false;
    }
  };
  // The timelines a scrub runs on: a scroll timeline or a view timeline.
  const isScrub = (kind: TimelineKind): boolean =>
    kind === 'scroll' || kind === 'view';
  // The progress of a scroll or a view timeline, read at each sample: the lowest and the highest of its numbers (see
  // ScrubReading). A run of samples that read the same kind of progress, null (no active phase) or a number, ends when the
  // other kind is read. The progress toggled while the window scrolled when the first sample of the run and the sample that
  // ends it were taken at different window scroll positions. A run that starts at the load, before the page scrolls, and
  // holds a number after it did not toggle.
  const recordProgress = (
    entry: TrackedAnimation,
    animation: Animation,
  ): void => {
    if (!isScrub(entry.info.timeline)) return;
    const progress = animation.effect?.getComputedTiming().progress;
    if (progress !== null && typeof progress !== 'number') return;
    const isNull = progress === null;
    if (entry.runNull !== isNull) {
      const [runX, runY] = entry.runScroll;
      if (entry.runNull !== null && (scrollX !== runX || scrollY !== runY))
        entry.toggledWhileScrolled = true;
      entry.runNull = isNull;
      entry.runScroll = [scrollX, scrollY];
    }
    if (progress === null) return;
    entry.progressLow =
      entry.progressLow === null
        ? progress
        : Math.min(entry.progressLow, progress);
    entry.progressHigh =
      entry.progressHigh === null
        ? progress
        : Math.max(entry.progressHigh, progress);
  };
  const tick = () => {
    const now = performance.now();
    if ((now > maxSampleMs && !held) || !document.documentElement) return;
    const at = Math.round(now);
    if (scrolledAt === null && (scrollX !== startX || scrollY !== startY))
      scrolledAt = at;
    const placed = new Set<TrackedAnimation>();
    for (const animation of document.getAnimations()) {
      const target = targetOf(animation);
      let entry = animations.get(animation);
      if (!entry) {
        try {
          entry = {
            info: describeAnimation(animation),
            firstSeen: at,
            seenRunning: false,
            path: target ? pathOf(target) : '',
            inView: [],
            offscreen: [],
            inViewOpen: false,
            offscreenOpen: false,
            progressLow: null,
            progressHigh: null,
            toggledWhileScrolled: false,
            runNull: null,
            runScroll: [0, 0],
          };
        } catch {
          continue;
        }
        animations.set(animation, entry);
      }
      // A loop is seen when it runs at a sample: its play state later, paused out of view, does not undo that.
      const running = animation.playState === 'running';
      if (running) entry.seenRunning = true;
      recordProgress(entry, animation);
      if (!target) continue;
      if (!tracks.has(target) && tracks.size < trackLimit)
        tracks.set(target, {
          selector: describe(target),
          path: pathOf(target),
          series: [],
          changing: false,
        });
      // Only an element with an animation that changes something is traced (see traceReport in probe-trace.ts).
      const track = tracks.get(target);
      if (track && entry.info.changes) track.changing = true;
      if (running) {
        placeSample(entry, target, at);
        placed.add(entry);
      }
    }
    // An animation that did not run at this sample is out of both kinds of span.
    for (const entry of animations.values())
      if (!placed.has(entry)) {
        entry.inViewOpen = false;
        entry.offscreenOpen = false;
      }
    for (const [element, track] of tracks) {
      if (!element.isConnected) continue;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      track.series.push([
        at,
        round(box.left + box.width / 2 + scrollX),
        round(box.top + box.height / 2 + scrollY),
        round(box.width),
        round(box.height),
        Number(style.opacity),
        style.transform,
      ]);
    }
  };
  // Keeps the sampler on past maxSampleMs while held: the scroll pass of the probe reads the page after the window.
  probe.holdSampling = (on) => {
    held = on;
  };
  setInterval(tick, intervalMs);
  // Layout Instability: the shifts the browser reports that no input caused, with the elements that moved and the
  // animations running at the time (see motionReport). Where the API is missing, there are none.
  const shifts: LayoutShift[] = [];
  // The animations in their active phase at a time of the timeline, the time a layout shift was reported at: an animation
  // still waiting out its delay, or one that has ended, moves nothing. Each says whether its element is in the flow of the
  // layout: one out of it (absolute, fixed) moves no other element by its size.
  const activeAt = (at: number): ActiveAnimation[] => {
    const active: ActiveAnimation[] = [];
    for (const animation of document.getAnimations()) {
      const target = targetOf(animation);
      if (!target || animation.startTime === null) continue;
      const timing = (animation.effect as AnimationEffect).getComputedTiming();
      const local = (at - Number(animation.startTime)) * animation.playbackRate;
      const start = Number(timing.delay ?? 0);
      const span = Number(timing.activeDuration ?? 0);
      if (local < start || local >= start + span) continue;
      const { position } = getComputedStyle(target);
      active.push({
        path: pathOf(target),
        inFlow: position !== 'absolute' && position !== 'fixed',
      });
    }
    return active;
  };

  if (
    typeof PerformanceObserver === 'function' &&
    PerformanceObserver.supportedEntryTypes?.includes('layout-shift')
  )
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as LayoutShiftEntry[]) {
        if (entry.hadRecentInput) continue;
        const sections = topLevel();
        const sources: ShiftSource[] = [];
        for (const source of entry.sources)
          if (source.node instanceof Element)
            sources.push({
              path: pathOf(source.node),
              section: sectionIndexOf(sections, source.node),
              before: [
                round(source.previousRect.left + scrollX),
                round(source.previousRect.top + scrollY),
              ],
            });
        if (sources.length > 0)
          shifts.push({
            at: Math.round(entry.startTime),
            active: activeAt(entry.startTime),
            sources,
          });
      }
    }).observe({ type: 'layout-shift', buffered: true });

  // Why an element is hidden now: no box (it, or an ancestor, is display none, or its box is empty), visibility hidden, or an
  // opacity of 0 with its ancestors' opacities. An element that is not on the page has no box.
  const hiddenReason = (element: Element | null): string | null => {
    if (!element) return 'no box';
    const box = element.getBoundingClientRect();
    if (
      element.getClientRects().length === 0 ||
      box.width === 0 ||
      box.height === 0
    )
      return 'no box';
    const { visibility } = getComputedStyle(element);
    if (visibility === 'hidden' || visibility === 'collapse')
      return 'visibility ' + visibility;
    if (opacityOf(element) === 0) return 'opacity 0';
    return null;
  };
  // What an element can hold as content (see holdsContent in probe-motion.ts): an image, and a control.
  const IMAGE_SELECTOR = 'img, picture, video, svg, canvas, [role="img"]';
  const CONTROL_SELECTOR =
    'a, button, input:not([type="hidden"]), select, textarea, [tabindex], [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="textbox"], [role="searchbox"], [role="combobox"], [role="slider"], [role="spinbutton"], [role="menuitem"], [role="tab"]';
  const inAriaHidden = (element: Element): boolean =>
    element.closest('[aria-hidden="true"]') !== null;
  // Whether the page declares an element decorative, so that a visitor is not shown it: the element is, or is inside, an
  // aria-hidden="true" element; or it has a presentation or a none role; or it is an img with an empty alt attribute. This is
  // the one rule of the page's declared decoration: first-screen-view leaves such a picture out (inspectComposition). A view
  // is read whatever its ARIA, so the rule is not for views.
  const declaredDecorative = (element: Element): boolean =>
    inAriaHidden(element) ||
    element.matches('[role="presentation"], [role="none"]') ||
    (element instanceof HTMLImageElement && element.getAttribute('alt') === '');
  probe.declaredDecorative = declaredDecorative;
  // Which element an element is, as a second load can tell it: its tag, the start of its text, and what it holds, in it or below
  // it: an image that is not in an aria-hidden subtree, and a control. Whether it is in an aria-hidden subtree tells decoration
  // apart. The class attribute is left out: a reveal changes it.
  const identityOf = (element: Element): ElementIdentity => ({
    tag: element.tagName.toLowerCase(),
    text: clean(element.textContent ?? '').slice(0, IDENTITY_TEXT_CHARS),
    image: [element, ...element.querySelectorAll(IMAGE_SELECTOR)].some(
      (node) => node.matches(IMAGE_SELECTOR) && !inAriaHidden(node),
    ),
    control:
      element.matches(CONTROL_SELECTOR) ||
      element.querySelector(CONTROL_SELECTOR) !== null,
    ariaHidden: inAriaHidden(element),
  });
  probe.visibilityOf = (paths) => {
    const readings: PathReadings = {};
    for (const path of paths) {
      const element = elementAt(path);
      if (element)
        readings[path] = {
          hidden: hiddenReason(element),
          element: identityOf(element),
        };
    }
    return readings;
  };

  // The finite animations running now on an element or on one of its ancestors. A loop is left out: it never ends.
  const finiteRunningOn = (element: Element): Animation[] =>
    document.getAnimations().filter((animation) => {
      const target = targetOf(animation);
      if (
        animation.playState !== 'running' ||
        !target ||
        !target.contains(element)
      )
        return false;
      return animation.effect?.getComputedTiming().endTime !== Infinity;
    });
  // Waits, for at most capMs from the call, for the finite animations running on the elements that elementsOf gives, or on
  // their ancestors, to end. It is asked again after each end: an animation that starts on the way is waited for too.
  const settleOn = async (
    elementsOf: () => Element[],
    capMs: number,
  ): Promise<void> => {
    const started = performance.now();
    for (;;) {
      const left = capMs - (performance.now() - started);
      const running = elementsOf().flatMap(finiteRunningOn);
      if (left <= 0 || running.length === 0) return;
      await Promise.race([
        Promise.allSettled(running.map((animation) => animation.finished)),
        new Promise<void>((resolve) => setTimeout(resolve, left)),
      ]);
    }
  };
  // Waits for the frames, then for the animations on the focused element and its ancestors to end, for at most capMs. A
  // focus scrolls its block into view, and a reveal of that block starts a little after: the element is read once that has
  // played, and past the cap it is read as it is (see focusOrder in probe-measure.ts).
  probe.settleFocus = async (frames, capMs) => {
    const started = performance.now();
    for (let frame = 0; frame < frames; frame++)
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
    await settleOn(
      () => (document.activeElement ? [document.activeElement] : []),
      capMs - (performance.now() - started),
    );
  };
  // Waits, for at most capMs, for the finite animations of the elements at these paths, and of their ancestors, to end: the
  // visibility is then read at the end of what plays (see settleVisibility in probe-measure.ts).
  probe.settleVisibility = (paths, capMs) =>
    settleOn(
      () =>
        paths.flatMap((path) => {
          const element = elementAt(path);
          return element ? [element] : [];
        }),
      capMs,
    );

  // A block or an inline axis of a timeline is the vertical or the horizontal one, by the writing mode of the element.
  const verticalAxis = (element: Element, axis: string): boolean => {
    const horizontalWriting =
      getComputedStyle(element).writingMode === 'horizontal-tb';
    return (
      axis === 'y' ||
      (axis === 'block'
        ? horizontalWriting
        : axis === 'inline' && !horizontalWriting)
    );
  };
  // The overflow of an element on an axis of a timeline, as it is computed.
  const overflowOn = (element: Element, axis: string): string => {
    const style = getComputedStyle(element);
    return verticalAxis(element, axis) ? style.overflowY : style.overflowX;
  };
  // Whether the content of an element is larger than its box on an axis of a timeline.
  const largerOn = (element: Element, axis: string): boolean =>
    verticalAxis(element, axis)
      ? element.scrollHeight > element.clientHeight
      : element.scrollWidth > element.clientWidth;
  // What a scroll or a view timeline follows, read when the report is: its source element, whether that is the
  // document's scroller, whether that element clips on the timeline's axis, whether the visitor can scroll it, and the range
  // its progress took (see ScrubReading). The visitor scrolls the document's scroller when the page is larger than the window,
  // and a box whose overflow on the axis is auto or scroll, whether its content overflows or not. A box that clips is never
  // scrolled by the visitor.
  const scrubOf = (
    animation: Animation,
    entry: TrackedAnimation,
  ): ScrubReading | null => {
    if (!isScrub(entry.info.timeline)) return null;
    const { source, axis } = animation.timeline as unknown as ScrollSource;
    const documentScroller = !!source && source === document.scrollingElement;
    const overflow = source === null ? 'visible' : overflowOn(source, axis);
    return {
      progressRange:
        entry.progressLow === null || entry.progressHigh === null
          ? null
          : [entry.progressLow, entry.progressHigh],
      toggledWhileScrolled: entry.toggledWhileScrolled,
      source: source ? describe(source) : 'nothing',
      sourcePath: source ? pathOf(source) : '',
      documentScroller,
      sourceClips: overflow === 'hidden',
      visitorScrolls:
        source !== null &&
        (documentScroller
          ? largerOn(source, axis)
          : overflow === 'auto' || overflow === 'scroll'),
    };
  };
  // What the sampler saw, and the state of each animation now. With a scope, only the animations and elements inside it.
  probe.motionReport = (scopeSpec) => {
    const scope = probe.scopeRoot(scopeSpec);
    const inScope = (element: Element | null | undefined) =>
      !scope || (element && scope.contains(element));
    const sections = topLevel();
    const live = new Set(document.getAnimations());
    const list: AnimationEntry[] = [];
    for (const [animation, entry] of animations) {
      const target = targetOf(animation);
      if (!inScope(target)) continue;
      const timing = (animation.effect as AnimationEffect).getComputedTiming();
      list.push({
        ...entry.info,
        section: target ? sectionIndexOf(sections, target) : null,
        firstSeen: entry.firstSeen,
        seenRunning: entry.seenRunning,
        state: animation.playState,
        live: live.has(animation),
        boxed: !!target && target.getClientRects().length > 0,
        // Running now with an end in sight or not: the time left, null when it never ends.
        remaining:
          timing.endTime === Infinity
            ? null
            : Math.round(
                Number(timing.endTime) - Number(timing.localTime ?? 0),
              ),
        path: entry.path,
        inView: entry.inView,
        offscreen: entry.offscreen,
        scrub: scrubOf(animation, entry),
      });
    }
    // Where each element that a shift moved is now, in page pixels. The last of a move can be too small for the browser to
    // report it, so the end of a move is read from the page, not summed from the shifts.
    const shiftedAt: Record<string, [number, number]> = {};
    for (const shift of shifts)
      for (const source of shift.sources) {
        if (source.path in shiftedAt) continue;
        const element = elementAt(source.path);
        if (!element) continue;
        const box = element.getBoundingClientRect();
        shiftedAt[source.path] = [
          round(box.left + scrollX),
          round(box.top + scrollY),
        ];
      }
    const seen: MotionTrack[] = [];
    for (const [element, track] of tracks)
      if (inScope(element))
        seen.push({
          selector: track.selector,
          path: track.path,
          section: sectionIndexOf(sections, element),
          series: track.series,
          changing: track.changing,
        });
    return {
      animations: list,
      tracks: seen,
      now: Math.round(performance.now()),
      scrolledAt,
      layoutShifts: shifts,
      shiftedAt,
    };
  };
}
