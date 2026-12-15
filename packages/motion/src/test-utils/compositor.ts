import { cdp, type CDPSession } from 'vitest/browser';

/*
 * The Chromium compositor reader of the tests (spec section 3.10): whether each animation ran on the compositor, the layers of the
 * page, its main-thread animation frames and its frame times. It reads the DevTools Protocol of the page, so it is Chromium only.
 *
 * What it relies on, checked in the Chromium of Playwright 1.64 under Vitest 4.1.11 (2026-12-01):
 * - `cdp()` of `vitest/browser` is the page's session of the Playwright provider, with `send`, `on`, `once` and `off`. The server
 *   creates its handler on the first command, and two first commands at once would each create one: the first command is awaited
 *   before any listener is added (see `page`).
 * - The test runs in an iframe of Vitest's page: `Runtime.evaluate` runs in the top document, so the DOM is read with
 *   `DOM.getDocument` pierced into the frames (see `backendNodesOf`).
 * - Trace: `Tracing.dataCollected` delivers the events. An animation opens with an `Animation` event (`ph: 'b'`) whose `args.data`
 *   holds `id`, `nodeId` and `state`. An `Animation` instant (`ph: 'n'`) of the same `id2.local` whose `args.data` holds
 *   `compositeFailed` (a bit set) and `unsupportedProperties` (the names) is an animation that did not composite; none is composited.
 * - Layers: `LayerTree.layerTreeDidChange` carries `layers`, each with a `layerId` and, for an element's own layer, its
 *   `backendNodeId`. It is not sent on `LayerTree.enable` alone, but after a change of the layers: a `will-change: transform`
 *   element added, then removed, gives one report with the layer and one without it (measured).
 *   `LayerTree.compositingReasons` lists the reasons, such as `ActiveOpacityAnimation` and `ActiveTranslateAnimation`.
 * - Frames: `AnimationFrame` (`devtools.timeline`, `ph: 'b'`) is a frame of the main thread that ran animations; `MainFrame.Draw`
 *   (`cc,benchmark`, `ph: 'X'`) is a frame the compositor drew. This Chromium emits no `PresentFrame` event.
 */

declare module 'vitest/browser' {
  interface CDPSession {
    /** Sends a command of the DevTools Protocol to the page and resolves its result. */
    send<T = unknown>(method: string, params?: object): Promise<T>;
    /** Listens to an event of the DevTools Protocol of the page. */
    on(event: string, listener: (payload: never) => void): CDPSession;
    /** Stops listening to an event, with the listener it was added with. */
    off(event: string, listener: (payload: never) => void): CDPSession;
  }
}

/** How a reading is taken: from the trace, or from the compositing reasons of the layer of the element. */
export type CompositorMethod = 'trace' | 'layer-tree';

/** An animation started during a record, and whether it ran on the compositor. */
export interface CompositorReading {
  /** The id of the animation in the trace, or its position among the animations of the record with the layer tree. */
  readonly id: string;
  /** Whether it ran on the compositor. */
  readonly composited: boolean;
  /** Why it did not, when it did not. */
  readonly reason?: string;
}

/** The categories of the trace: the animation events, and the frames of the main thread and of the compositor. */
const TRACE_CATEGORIES = [
  'blink.animations',
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'cc',
  'benchmark',
];

/** The methods, in the order `calibrate` tries them. */
const METHODS: readonly CompositorMethod[] = ['trace', 'layer-tree'];

/** The attribute that marks an element while its backend node id is read from the DOM tree. */
const TAG = 'data-udx-compositor';

/** How many frames `refresh` waits for the layer tree to be reported. */
const LAYER_TREE_WAIT_FRAMES = 120;

/** One event of a trace, with the fields the reader reads. */
interface TraceEvent {
  readonly name: string;
  readonly ph: string;
  readonly ts: number;
  readonly id2?: { readonly local?: string };
  readonly args?: { readonly data?: AnimationData };
}

/** The data of an `Animation` event: the id of the animation, and the failure of its composite when it failed. */
interface AnimationData {
  readonly id?: string | number;
  readonly compositeFailed?: number;
  readonly unsupportedProperties?: readonly string[];
}

/** A layer of `LayerTree.layerTreeDidChange`. */
interface Layer {
  readonly layerId: string;
  readonly backendNodeId?: number;
}

/** The compositing reasons of a layer, from `LayerTree.compositingReasons`. */
interface CompositingReasons {
  readonly compositingReasons: readonly string[];
  readonly compositingReasonIds: readonly string[];
}

/** A node of `DOM.getDocument`, pierced into the frames of the page. */
interface DomNode {
  readonly backendNodeId?: number;
  readonly attributes?: readonly string[];
  readonly children?: readonly DomNode[];
  readonly contentDocument?: DomNode;
}

/** The layer watch of `watchLayers`. */
interface LayerWatch {
  /** Makes the page report its layer tree, and resolves the layers it reports. */
  refresh(): Promise<readonly Layer[]>;
  /** Stops watching, and disables the layer tree. */
  dispose(): Promise<void>;
}

/** The session of the page, once its first command has been answered. */
let pageSession: Promise<CDPSession> | undefined;

/**
 * The DevTools session of the page. Its first command is awaited here, before any listener is added to the session.
 * @returns The session.
 */
function page(): Promise<CDPSession> {
  pageSession ??= cdp()
    .send('DOM.enable')
    .then(() => cdp());
  return pageSession;
}

/**
 * Waits for `count` frames of the page.
 * @param count - The number of frames.
 */
async function frames(count: number): Promise<void> {
  for (let index = 0; index < count; index++) {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  }
}

/**
 * Waits for `ms` milliseconds.
 * @param ms - The duration.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Records the trace of one run: it starts before `run` and ends after it, and its events are collected from the page.
 * @param run - The run to record.
 * @returns The events of the trace, in the order they were reported.
 */
async function traceOf(
  run: () => Promise<void>,
): Promise<readonly TraceEvent[]> {
  const session = await page();
  const events: TraceEvent[] = [];
  let onComplete: () => void = () => undefined;
  const completed = new Promise<void>((resolve) => {
    onComplete = () => resolve();
  });
  const collect = (chunk: { readonly value: readonly TraceEvent[] }): void => {
    for (const event of chunk.value) events.push(event);
  };
  const complete = (): void => onComplete();
  session.on('Tracing.dataCollected', collect);
  session.on('Tracing.tracingComplete', complete);
  try {
    await session.send('Tracing.start', {
      transferMode: 'ReportEvents',
      traceConfig: {
        recordMode: 'recordAsMuchAsPossible',
        includedCategories: TRACE_CATEGORIES,
      },
    });
    try {
      await run();
    } finally {
      await session.send('Tracing.end');
      await completed;
    }
  } finally {
    session.off('Tracing.dataCollected', collect);
    session.off('Tracing.tracingComplete', complete);
  }
  return events;
}

/**
 * Whether a trace event is an `Animation` instant that reports a failed composite.
 * @param event - The event.
 * @returns True when the composite of the animation failed.
 */
function compositeFailed(event: TraceEvent): boolean {
  return (
    event.name === 'Animation' &&
    event.ph === 'n' &&
    (event.args?.data?.compositeFailed ?? 0) !== 0
  );
}

/**
 * Why an animation did not composite, from the data of its failure.
 * @param data - The data of the failure.
 * @returns The reason, with the bits of `compositeFailed`.
 */
function failureReason(data: AnimationData): string {
  const properties = data.unsupportedProperties?.join(', ');
  const failure = `compositeFailed ${data.compositeFailed}`;
  return properties ? `unsupported ${properties} (${failure})` : failure;
}

/**
 * The readings of one record from the trace.
 * @param run - The run to record.
 * @returns One reading per animation that began during the record.
 */
async function traceReadings(
  run: () => Promise<void>,
): Promise<readonly CompositorReading[]> {
  const events = await traceOf(async () => {
    await run();
    await frames(2);
  });
  const animations = events.filter((event) => event.name === 'Animation');
  return animations
    .filter((event) => event.ph === 'b')
    .map((begin): CompositorReading => {
      const id = String(begin.args?.data?.id ?? begin.id2?.local ?? '');
      const failure = animations.find(
        (event) =>
          compositeFailed(event) && event.id2?.local === begin.id2?.local,
      );
      if (failure === undefined) return { id, composited: true };
      return {
        id,
        composited: false,
        reason: failureReason(failure.args?.data ?? {}),
      };
    });
}

/**
 * Whether a compositing reason is the reason of an animation.
 * @param reason - The identifier of the reason, such as `ActiveOpacityAnimation`.
 * @returns True for the reasons of an active animation.
 */
function isAnimationReason(reason: string): boolean {
  return /^Active\w*Animation$/.test(reason);
}

/**
 * The element an animation acts on, if it acts on one.
 * @param animation - The animation.
 * @returns The target element, or null.
 */
function targetOf(animation: Animation): Element | null {
  return animation.effect instanceof KeyframeEffect
    ? animation.effect.target
    : null;
}

/**
 * Enables the layer tree of the page and keeps the layers it reports. The page reports its tree after a change of its layers, and not
 * on `enable` alone: `refresh` adds a layer and then removes it, and resolves the report that comes without it.
 * @param session - The session of the page.
 * @returns The watch.
 */
async function watchLayers(session: CDPSession): Promise<LayerWatch> {
  let latest: readonly Layer[] | undefined;
  const onChange = (payload: { readonly layers?: readonly Layer[] }): void => {
    latest = payload.layers ?? [];
  };
  const nextReport = async (): Promise<readonly Layer[]> => {
    latest = undefined;
    for (
      let waited = 0;
      latest === undefined && waited < LAYER_TREE_WAIT_FRAMES;
      waited++
    ) {
      await frames(1);
    }
    if (latest === undefined)
      throw new Error('no reading: the layer tree was not reported');
    return latest;
  };
  session.on('LayerTree.layerTreeDidChange', onChange);
  await session.send('LayerTree.enable');
  return {
    async refresh() {
      const probe = document.createElement('div');
      probe.style.position = 'absolute';
      probe.style.top = '0px';
      probe.style.left = '0px';
      probe.style.width = '1px';
      probe.style.height = '1px';
      probe.style.willChange = 'transform';
      document.body.append(probe);
      try {
        await nextReport();
      } finally {
        probe.remove();
      }
      return nextReport();
    },
    async dispose() {
      session.off('LayerTree.layerTreeDidChange', onChange);
      await session.send('LayerTree.disable');
    },
  };
}

/**
 * The backend node ids of elements. Each element is marked with an attribute for the walk of the DOM tree, which pierces into the
 * frames, and the mark is removed before the function returns.
 * @param session - The session of the page.
 * @param elements - The elements.
 * @returns The backend node id of each element that the DOM tree holds.
 */
async function backendNodesOf(
  session: CDPSession,
  elements: readonly Element[],
): Promise<Map<Element, number>> {
  elements.forEach((element, index) =>
    element.setAttribute(TAG, String(index)),
  );
  try {
    const { root } = await session.send<{ readonly root: DomNode }>(
      'DOM.getDocument',
      { depth: -1, pierce: true },
    );
    const byMark = new Map<string, number>();
    const visit = (node: DomNode): void => {
      const attributes = node.attributes ?? [];
      for (let index = 0; index + 1 < attributes.length; index += 2) {
        if (attributes[index] === TAG && node.backendNodeId !== undefined) {
          byMark.set(attributes[index + 1], node.backendNodeId);
        }
      }
      for (const child of node.children ?? []) visit(child);
      if (node.contentDocument !== undefined) visit(node.contentDocument);
    };
    visit(root);
    const nodes = new Map<Element, number>();
    elements.forEach((element, index) => {
      const id = byMark.get(String(index));
      if (id !== undefined) nodes.set(element, id);
    });
    return nodes;
  } finally {
    for (const element of elements) element.removeAttribute(TAG);
  }
}

/**
 * The reading of one animation from the layer of its element.
 * @param session - The session of the page.
 * @param id - The position of the animation among the animations of the record.
 * @param target - The element the animation acts on.
 * @param layers - The layers of the layer tree.
 * @param nodes - The backend node ids of the elements.
 * @returns The reading: composited when the layer of the element has the reason of an animation.
 */
async function layerReading(
  session: CDPSession,
  id: string,
  target: Element | null,
  layers: readonly Layer[],
  nodes: ReadonlyMap<Element, number>,
): Promise<CompositorReading> {
  const node = target === null ? undefined : nodes.get(target);
  const layer =
    node === undefined
      ? undefined
      : layers.find((candidate) => candidate.backendNodeId === node);
  if (layer === undefined)
    return { id, composited: false, reason: 'no layer of its own' };
  const reasons = await session.send<CompositingReasons>(
    'LayerTree.compositingReasons',
    { layerId: layer.layerId },
  );
  if (reasons.compositingReasonIds.some(isAnimationReason))
    return { id, composited: true };
  return {
    id,
    composited: false,
    reason:
      reasons.compositingReasons.join('; ') || 'no reason of an animation',
  };
}

/**
 * The readings of one record from the layer tree.
 * @param run - The run to record.
 * @returns One reading per animation that the record added to the document.
 */
async function layerReadings(
  run: () => Promise<void>,
): Promise<readonly CompositorReading[]> {
  const session = await page();
  const watch = await watchLayers(session);
  try {
    const before = new Set(document.getAnimations());
    await run();
    await frames(3);
    const started = document
      .getAnimations()
      .filter((animation) => !before.has(animation));
    const layers = await watch.refresh();
    const targets = started.map(targetOf);
    const nodes = await backendNodesOf(
      session,
      targets.filter((target): target is Element => target !== null),
    );
    const readings: CompositorReading[] = [];
    for (const [index, target] of targets.entries()) {
      readings.push(
        await layerReading(session, String(index), target, layers, nodes),
      );
    }
    return readings;
  } finally {
    await watch.dispose();
  }
}

/**
 * Records the animations that `run` starts, and whether each one ran on the compositor.
 * @param run - Starts the animations.
 * @param method - How the reading is taken: the trace (the default) or the layer tree.
 * @returns One reading per animation the record started.
 */
export function recordCompositor(
  run: () => Promise<void>,
  method: CompositorMethod = 'trace',
): Promise<readonly CompositorReading[]> {
  return method === 'trace' ? traceReadings(run) : layerReadings(run);
}

/**
 * Plays the two controls with one method: a plain `opacity` animation, which must composite, and a plain `width` one, which must not.
 * @param method - The method to read with.
 * @returns The readings of each control.
 */
export async function controlReadings(method: CompositorMethod): Promise<{
  readonly opacity: readonly CompositorReading[];
  readonly width: readonly CompositorReading[];
}> {
  return {
    opacity: await control('opacity', method),
    width: await control('width', method),
  };
}

/**
 * Plays one control on a box of its own, and removes the box after the record.
 * @param property - The property the control animates.
 * @param method - The method to read with.
 * @returns The readings of the control.
 */
async function control(
  property: 'opacity' | 'width',
  method: CompositorMethod,
): Promise<readonly CompositorReading[]> {
  const element = document.createElement('div');
  element.style.width = '40px';
  element.style.height = '40px';
  document.body.append(element);
  try {
    return await recordCompositor(async () => {
      element.animate(
        property === 'opacity'
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ width: '40px' }, { width: '120px' }],
        { duration: 1000, fill: 'both' },
      );
    }, method);
  } finally {
    element.getAnimations().forEach((animation) => animation.cancel());
    element.remove();
  }
}

/**
 * Calibrates the reader: each method is tried in turn on the two controls, and the first that reads the opacity as composited and the
 * width as not composited is the method of the reader.
 * @returns The method that tells the controls apart, or null: there is no reading.
 */
export async function calibrate(): Promise<CompositorMethod | null> {
  for (const method of METHODS) {
    const { opacity, width } = await controlReadings(method);
    const told =
      opacity.length > 0 &&
      opacity.every((reading) => reading.composited) &&
      width.length > 0 &&
      width.every((reading) => !reading.composited);
    if (told) return method;
  }
  return null;
}

/**
 * The number of compositor layers of the page, from its layer tree.
 * @returns The number of layers.
 */
export async function layerCount(): Promise<number> {
  const session = await page();
  const watch = await watchLayers(session);
  try {
    await frames(3);
    return (await watch.refresh()).length;
  } finally {
    await watch.dispose();
  }
}

/**
 * The main-thread animation frames of the page during `ms`: the `AnimationFrame` events that begin in the trace.
 * @param ms - The duration of the record, in milliseconds.
 * @returns The number of frames.
 */
export async function mainThreadAnimationFrames(ms: number): Promise<number> {
  const events = await traceOf(() => sleep(ms));
  return events.filter(
    (event) => event.name === 'AnimationFrame' && event.ph === 'b',
  ).length;
}

/**
 * The durations of the main-thread animation frames of a record, in milliseconds: each `AnimationFrame` of the trace, from its begin to
 * its end. The cost of an animation that runs on the main thread is read here (spec section 4.6, point 7).
 * @param run - The run to record.
 * @returns The duration of each frame, in the order of its begin.
 */
export async function animationFrameDurations(
  run: () => Promise<void>,
): Promise<readonly number[]> {
  const events = await traceOf(async () => {
    await run();
    await frames(2);
  });
  const begins = new Map<string, number>();
  const durations: number[] = [];
  for (const event of events) {
    if (event.name !== 'AnimationFrame') continue;
    const key = event.id2?.local ?? '';
    if (event.ph === 'b') {
      begins.set(key, event.ts);
    } else if (event.ph === 'e') {
      const begin = begins.get(key);
      if (begin !== undefined) durations.push((event.ts - begin) / 1000);
      begins.delete(key);
    }
  }
  return durations;
}

/**
 * The frame times of the page during `ms`: the interval, in milliseconds, between each two successive frames the compositor drew
 * (the `MainFrame.Draw` events of the trace).
 * @param ms - The duration of the record, in milliseconds.
 * @returns The interval between each two successive frames, in order.
 */
export async function frameTimes(ms: number): Promise<readonly number[]> {
  const events = await traceOf(() => sleep(ms));
  const draws = events
    .filter((event) => event.name === 'MainFrame.Draw' && event.ph === 'X')
    .map((event) => event.ts)
    .sort((first, second) => first - second);
  return draws.slice(1).map((ts, index) => (ts - draws[index]) / 1000);
}
