#!/usr/bin/env node
// Probes a design agent project's page and prints a structured text report: node scripts/probe.mjs <projectDir>
//   [--width <px>] [--dark] [--section <n|selector>] [--motion] [--filmstrip] [--json]
// The page is served as look does (a free port, its own vite cache) and read in Chromium: its height, each
// top-level section (box, background, headings with their computed size and weight), horizontal overflow, the
// controls covered by another element or smaller than the minimum target, the texts covered by an element that
// paints over them, the first Tab stops, and the text
// that fails its contrast (over an image or a gradient, measured on the pixels with the text hidden), the content
// hidden in a horizontal scroll area, the content cut off by an ancestor with overflow hidden (and the texts truncated
// with an ellipsis, as warnings), the tabs outside the viewport or their tablist, the chips whose text wraps, the short texts broken over two lines and the
// texts that touch, the texts that touch a polygon clip-path edge, and the primary actions of the first section that end
// below the first screen. Then each tab that is not selected and each collapsed disclosure of the main content is
// activated and the findings of the region that appears are added, labelled "(tab <name>)" or "(expanded <name>)". With --motion, the animations (target, duration, easing, iterations, direction,
// keyframes) and the motion of the animated elements sampled for six seconds, then a short pass under
// prefers-reduced-motion: reduce. With --filmstrip, eight frames of the first viewport over four seconds in one PNG.
// Findings are lines "FAIL <kind> <where>: <detail>" or "WARN ...". Exit codes: 0 no FAIL, 1 a FAIL, 2 usage,
// 3 the probe itself could not run (no dev server, no browser).
// Without --width the page is probed at 390, 1024 and 1440 pixels (a phone, a tablet, a desktop), and at each viewport
// breakpoint the project's source uses (md: and max-md:, min-[40rem]:, ...) and one pixel under it (768 and 767), and
// each finding is labelled with its width, "[390px]"; with --width, at that width only, unlabelled.
// The composition is read too: the height of a section that changes between its tabs (WARN tab-height-jump), a large
// zone of a section or of a framed view that holds nothing, or the column of a two-column layout that ends well above
// the other one, at a desktop width (WARN empty-zone), and a figure or product view whose labels or title wrap (WARN
// compressed-view). At the widths with a usual height (USUAL_HEIGHTS), the primary actions of the first section that
// end below the first screen (WARN first-screen-action), and the texts that touch the cut edge of a clip-path polygon
// (WARN text-touching-clip) are read with the layout.
// --section limits the sections, the controls and the motion to one section (its 1-based number or a CSS
// selector) and skips the checks of the whole page (overflow, contrast, focus order).
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scrollThroughPage } from '../../design-agent-step0/scripts/capture.mjs';
import { probeWidths } from './breakpoints.mjs';
import {
  COMPOSITION_OPTIONS,
  compositionFindings,
  DESKTOP_MIN_WIDTH,
  inspectComposition,
} from './composition-checks.mjs';
import { captureFilmstrip } from './filmstrip.mjs';
import {
  FIRST_SCREEN_OPTIONS,
  firstScreenFindings,
  inspectFirstScreen,
} from './first-screen-checks.mjs';
import { inspectLayout, LAYOUT_OPTIONS } from './layout-checks.mjs';
import { LOOK_DIR } from './look.mjs';
import { inspectOverflow, runPageChecks } from './page-checks.mjs';
import {
  MOBILE_MAX_WIDTH,
  parseSectionSpec,
  usualHeightOf,
  withProjectPage,
} from './page-session.mjs';
import { SCOPE_SELECTOR, stateLabel, visitStates } from './probe-states.mjs';
import { analyzeTabHeights, measureTabHeights } from './tab-heights.mjs';
import {
  analyzeMotion,
  analyzeReducedMotion,
  animationLine,
} from './probe-motion.mjs';

export const INFRASTRUCTURE_EXIT = 3;
// The smallest target of a control, in CSS pixels, and on a phone.
export const MIN_TARGET = 24;
export const MIN_TARGET_MOBILE = 48;
export const FOCUS_STOPS = 15;
// The sampling window of --motion, counted from the start of the load, and the short pass under reduced motion.
export const MOTION_WINDOW_MS = 6000;
export const REDUCED_WINDOW_MS = 1500;
// A kind of finding that has more lines than this lists the first ones and counts the rest.
const MAX_LINES_PER_KIND = 8;
// The widths probed when no --width is given: a phone, a tablet and a desktop.
export const PROBE_WIDTHS = [390, 1024, 1440];

export const USAGE =
  'usage: node scripts/probe.mjs <projectDir> [--width <px>] [--dark] [--section <n|selector>] [--motion] [--filmstrip] [--json]';

// The options of the command line; throws an Error carrying the usage on a mistake.
export function parseArgs(argv) {
  const options = {
    projectDir: null,
    widths: PROBE_WIDTHS,
    breakpoints: true,
    dark: false,
    section: null,
    motion: false,
    filmstrip: false,
    json: false,
  };
  const rest = [...argv];
  const value = (flag) => {
    const next = rest.shift();
    if (next === undefined) throw new Error(flag + ' needs a value\n' + USAGE);
    return next;
  };
  while (rest.length > 0) {
    const arg = rest.shift();
    if (arg === '--width') {
      const width = Number(value(arg));
      if (!Number.isInteger(width) || width < 200)
        throw new Error('--width needs a width in pixels\n' + USAGE);
      options.widths = [width];
      options.breakpoints = false;
    } else if (arg === '--section') {
      options.section = parseSectionSpec(value(arg));
    } else if (arg === '--dark') options.dark = true;
    else if (arg === '--motion') options.motion = true;
    else if (arg === '--filmstrip') options.filmstrip = true;
    else if (arg === '--json') options.json = true;
    else if (arg.startsWith('--'))
      throw new Error('unknown option ' + arg + '\n' + USAGE);
    else if (options.projectDir === null) options.projectDir = arg;
    else throw new Error('one project only\n' + USAGE);
  }
  if (options.projectDir === null) throw new Error(USAGE);
  return options;
}

export const minTarget = (width) =>
  width < MOBILE_MAX_WIDTH ? MIN_TARGET_MOBILE : MIN_TARGET;

const inSection = (section) => (section ? ' (section ' + section + ')' : '');
const control = (entry) =>
  entry.selector +
  (entry.label ? ' "' + entry.label + '"' : '') +
  inSection(entry.section);

// The findings of the parts of a probe that are not motion: { level, kind, where, detail }.
export function analyzePage({
  session,
  pageChecks,
  controls,
  coveredText,
  layout,
  composition,
  tabHeights,
  focus,
  firstScreen,
  width,
}) {
  const findings = [];
  // The capture's failures: "console error: <capture>: <message>" and "blank: <capture> has no visible text".
  for (const failure of session) {
    const blank = failure.startsWith('blank');
    findings.push({
      level: 'FAIL',
      kind: blank ? 'blank-page' : 'console-error',
      where: 'page',
      detail: blank
        ? 'the page has no visible text'
        : failure.replace(/^console error: [\w-]+: /, ''),
    });
  }
  for (const found of pageChecks?.failures ?? [])
    findings.push({
      level: 'FAIL',
      kind: found.kind.replace(/ /g, '-'),
      where: 'page',
      detail: found.detail,
    });
  for (const found of pageChecks?.warnings ?? [])
    findings.push({
      level: 'WARN',
      kind: found.kind.replace(/[ /:]+/g, '-'),
      where: 'page',
      detail: found.detail,
    });
  for (const entry of controls?.covered ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'covered-control',
      where: control(entry),
      detail: 'covered by ' + entry.by,
    });
  for (const entry of coveredText?.covered ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'covered-text',
      where: '"' + entry.text + '"' + inSection(entry.section),
      detail: 'covered by ' + entry.by,
    });
  for (const entry of layout?.innerScroll ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'inner-scroll',
      where: entry.selector + inSection(entry.section),
      detail:
        'content hidden in a horizontal scroll area (' +
        entry.scrollWidth +
        'px of content in ' +
        entry.clientWidth +
        'px)',
    });
  for (const entry of layout?.clipped ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'clipped-content',
      where: '"' + entry.excerpt + '"' + inSection(entry.section),
      detail:
        'clipped by ' +
        entry.selector +
        ' by ' +
        entry.by +
        'px (' +
        entry.side +
        ')',
    });
  for (const entry of layout?.truncated ?? [])
    findings.push({
      level: 'WARN',
      kind: 'truncated-text',
      where: '"' + entry.excerpt + '"' + inSection(entry.section),
      detail:
        'cut off by ' +
        entry.selector +
        ' by ' +
        entry.by +
        'px (' +
        entry.side +
        ')',
    });
  for (const entry of layout?.offscreenTabs ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'offscreen-tab',
      where: '"' + entry.text + '"' + inSection(entry.section),
      detail:
        'outside the ' +
        entry.outside +
        ' by ' +
        entry.by +
        'px (' +
        entry.side +
        ')' +
        (entry.outside === 'tablist'
          ? ', and the tablist does not scroll'
          : ''),
    });
  for (const entry of layout?.wrappedChips ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'wrapped-chip',
      where: '"' + entry.text + '"' + inSection(entry.section),
      detail: entry.selector + ' wraps its text over ' + entry.lines + ' lines',
    });
  for (const entry of layout?.shortTokens ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'short-token-break',
      where: '"' + entry.text + '"' + inSection(entry.section),
      detail: 'a short text broken over two lines in ' + entry.selector,
    });
  for (const entry of layout?.touching ?? [])
    findings.push({
      level: 'FAIL',
      kind: 'text-touching',
      where:
        '"' +
        entry.first +
        '" / "' +
        entry.second +
        '"' +
        inSection(entry.section),
      detail: 'texts touch (gap ' + entry.gap + 'px)',
    });
  for (const entry of layout?.clipTouching ?? [])
    findings.push({
      level: 'WARN',
      kind: 'text-touching-clip',
      where: '"' + entry.text + '"' + inSection(entry.section),
      detail:
        'gap ' +
        entry.gap +
        'px to the cut edge of ' +
        entry.clipper +
        ' (clip-path)',
    });
  findings.push(
    ...analyzeTabHeights(tabHeights ?? []),
    ...compositionFindings(composition),
    ...firstScreenFindings(firstScreen, width),
  );
  const minimum = minTarget(width);
  for (const entry of controls?.sizes ?? [])
    if (entry.width < minimum || entry.height < minimum)
      findings.push({
        level: 'FAIL',
        kind: 'small-control',
        where: control(entry),
        detail:
          entry.width +
          'x' +
          entry.height +
          ' (needs ' +
          minimum +
          'x' +
          minimum +
          ')',
      });
  for (const stop of focus ?? []) {
    if (!stop.visible)
      findings.push({
        level: 'WARN',
        kind: 'focus-hidden',
        where: control(stop),
        detail:
          'Tab ' + stop.order + ' lands on an element that is not visible',
      });
    else if (!stop.indicator)
      findings.push({
        level: 'WARN',
        kind: 'focus-indicator',
        where: control(stop),
        detail:
          'Tab ' +
          stop.order +
          ': the focused element looks the same as when not focused',
      });
  }
  return findings;
}

// The findings of the regions that tabs and disclosures show, labelled with the state; a finding that the page
// already has (an overflow seen again, say) is not repeated. Skipped states whose control could not be clicked
// are warnings.
export function analyzeStates(
  { states = [], stateSkips = [], ...page },
  width,
) {
  const seen = new Set(
    analyzePage({
      session: [],
      pageChecks: page.pageChecks,
      controls: page.controls,
      coveredText: page.coveredText,
      layout: page.layout,
      width,
    }).map(formatFinding),
  );
  const findings = [];
  for (const state of states)
    for (const finding of analyzePage({ ...state, session: [], width })) {
      const key = formatFinding(finding);
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({
        ...finding,
        where: finding.where + ' (' + state.label + ')',
      });
    }
  for (const skip of stateSkips)
    if (skip.unreachable)
      findings.push({
        level: 'WARN',
        kind: 'state-unreachable',
        where: '"' + skip.name + '" (' + skip.kind + ')',
        detail: 'could not be activated: ' + skip.reason,
      });
  return findings;
}

export const formatFinding = ({ level, kind, where, detail }) =>
  level + ' ' + kind + ' ' + where + ': ' + detail;

// The finding lines, FAIL first, at most MAX_LINES_PER_KIND per kind and level, the rest counted.
export function findingLines(findings) {
  const groups = new Map();
  for (const finding of findings) {
    const key = finding.level + ' ' + finding.kind + (finding.width ?? '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(finding);
  }
  const lines = [];
  for (const group of groups.values()) {
    for (const finding of group.slice(0, MAX_LINES_PER_KIND))
      lines.push(formatFinding(finding));
    if (group.length > MAX_LINES_PER_KIND)
      lines.push(
        group[0].level +
          ' ' +
          group[0].kind +
          ' ' +
          (group.length - MAX_LINES_PER_KIND) +
          ' more' +
          (group[0].width ? widthLabel(group[0].width) : ''),
      );
  }
  return [
    ...lines.filter((line) => line.startsWith('FAIL')),
    ...lines.filter((line) => line.startsWith('WARN')),
  ];
}

// Tabs through the page from its start: the first stops, each with its label and whether its focus shows.
async function focusOrder(page, reload) {
  await reload();
  await page.evaluate(() => window.__probe.freezeTransitions(true));
  const stops = [];
  const seen = new Set();
  for (let order = 1; order <= FOCUS_STOPS; order++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => window.__probe.focusInfo());
    if (!info || seen.has(info.key)) break;
    seen.add(info.key);
    const indicator = await page.evaluate(() =>
      window.__probe.focusIndicatorShown(),
    );
    stops.push({ order, ...info, indicator });
  }
  await page.evaluate(() => window.__probe.freezeTransitions(false));
  return stops;
}

const waitForPageTime = (page, ms) =>
  page.waitForFunction((target) => performance.now() >= target, ms, {
    polling: 100,
  });

const readMotion = (page, section) =>
  page.evaluate((spec) => window.__probe.motionReport(spec), section);

// Everything the probe reads in one page session. Resolves the raw measures, before any judgement.
export async function measure(
  { page, viewport, reload },
  options,
  filmstripFile,
) {
  const { section } = options;
  const result = { motion: null, reduced: null };
  // The first load's animations are sampled first, before anything scrolls or reloads the page.
  if (options.motion) {
    await waitForPageTime(page, MOTION_WINDOW_MS);
    result.motion = await readMotion(page, section);
  }
  await scrollThroughPage(page, viewport.height);
  result.size = await page.evaluate(() => window.__probe.pageSize());
  result.sections = await page.evaluate(
    (spec) => window.__probe.sections(spec),
    section,
  );
  result.controls = await page.evaluate(
    (spec) => window.__probe.controls(spec),
    section,
  );
  result.coveredText = await page.evaluate(
    (spec) => window.__probe.coveredText(spec),
    section,
  );
  result.layout = await page.evaluate(inspectLayout, {
    ...LAYOUT_OPTIONS,
    scope: section,
  });
  result.composition = await page.evaluate(inspectComposition, {
    ...COMPOSITION_OPTIONS,
    scope: section,
    emptyZones: viewport.width >= DESKTOP_MIN_WIDTH,
  });
  if (section === null) {
    result.overflow = await page.evaluate(inspectOverflow);
    result.pageChecks = await runPageChecks(page, { dark: options.dark });
    // Only at the widths that have a usual height: the first screen is that height.
    if (usualHeightOf(viewport.width) !== null)
      result.firstScreen = await page.evaluate(
        inspectFirstScreen,
        FIRST_SCREEN_OPTIONS,
      );
    result.focus = await focusOrder(page, reload);
  }
  if (options.filmstrip) {
    await captureFilmstrip(page, { outFile: filmstripFile });
    await page.evaluate(() => window.__probe.freezeTransitions(false));
  }
  result.states = [];
  const visits = await visitStates(page, { within: section }, async (state) => {
    result.states.push({
      label: stateLabel(state),
      controls: await page.evaluate(
        (spec) => window.__probe.controls(spec),
        SCOPE_SELECTOR,
      ),
      coveredText: await page.evaluate(
        (spec) => window.__probe.coveredText(spec),
        SCOPE_SELECTOR,
      ),
      layout: await page.evaluate(inspectLayout, {
        ...LAYOUT_OPTIONS,
        scope: SCOPE_SELECTOR,
      }),
      pageChecks: await runPageChecks(page, { scope: SCOPE_SELECTOR }),
    });
  });
  result.stateSkips = visits.skipped;
  result.tabHeights = await measureTabHeights(page, {
    within: section,
    reload,
  });
  if (options.motion) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reload();
    await waitForPageTime(page, REDUCED_WINDOW_MS);
    result.reduced = await readMotion(page, section);
  }
  return result;
}

// The probe of a project at one width: resolves { options (with the width), projectDir, measures, findings, filmstrip }.
export async function probeWidth(options, width, filmstripName) {
  const projectDir = resolve(options.projectDir);
  const lookDir = join(projectDir, LOOK_DIR);
  await mkdir(lookDir, { recursive: true });
  const filmstrip = options.filmstrip ? join(lookDir, filmstripName) : null;
  const { value, failures } = await withProjectPage(
    projectDir,
    { width, dark: options.dark },
    (context) => measure(context, options, filmstrip),
  );
  const findings = [
    ...analyzePage({
      session: failures,
      pageChecks: value.pageChecks,
      controls: value.controls,
      coveredText: value.coveredText,
      layout: value.layout,
      composition: value.composition,
      tabHeights: value.tabHeights,
      focus: value.focus,
      firstScreen: value.firstScreen,
      width,
    }),
    ...analyzeStates(value, width),
    ...(value.motion ? analyzeMotion(value.motion) : []),
    ...(value.reduced ? analyzeReducedMotion(value.reduced) : []),
  ];
  return {
    options: { ...options, width },
    projectDir,
    measures: value,
    findings,
    filmstrip,
  };
}

// The label of a finding of a probe at several widths.
const widthLabel = (width) => ' [' + width + 'px]';

// The whole probe of a project. One width (--width): the probe at that width. Several: { options, projectDir, runs,
// findings }, the runs being the probes of each width and the findings theirs, each labelled with its width.
export async function probeProject(options) {
  const widths = options.breakpoints
    ? await probeWidths(options.projectDir, options.widths)
    : options.widths;
  if (widths.length === 1)
    return probeWidth(options, widths[0], 'filmstrip.png');
  const runs = [];
  for (const width of widths)
    runs.push(await probeWidth(options, width, 'filmstrip-' + width + '.png'));
  return {
    options,
    projectDir: runs[0].projectDir,
    runs,
    findings: runs.flatMap((run) =>
      run.findings.map((finding) => ({
        ...finding,
        width: run.options.width,
        where: finding.where + widthLabel(run.options.width),
      })),
    ),
  };
}

const px = (value) => Math.round(value) + 'px';

// The text of the report: what was measured at each width, then the findings.
export function formatReport(probe) {
  const runs = probe.runs ?? [probe];
  const lines = runs.flatMap((run) => formatMeasures(run));
  const found = findingLines(probe.findings);
  const { findings } = probe;
  lines.push(
    'findings (' +
      findings.filter((f) => f.level === 'FAIL').length +
      ' FAIL, ' +
      findings.filter((f) => f.level === 'WARN').length +
      ' WARN):',
  );
  if (found.length === 0) lines.push('  none');
  for (const line of found) lines.push(line);
  return lines.join('\n');
}

// The line of the first screen: its usual height, and where the primary actions of the first section end.
function firstScreenLine(firstScreen, width) {
  const ends = firstScreen.actions.map((action) => action.bottom);
  return (
    'first screen ' +
    usualHeightOf(width) +
    'px: ' +
    ends.length +
    ' primary action' +
    (ends.length === 1 ? '' : 's') +
    (ends.length ? ' ending at y ' + ends.join(', ') : '')
  );
}

// The lines of what a probe at one width measured.
function formatMeasures({ options, projectDir, measures, filmstrip }) {
  const lines = [];
  const mode = [
    'width ' + options.width,
    options.dark ? 'dark' : 'light',
    options.motion ? 'motion' : null,
    options.section !== null ? 'section ' + options.section : null,
  ].filter(Boolean);
  lines.push('probe ' + projectDir + ' (' + mode.join(', ') + ')');
  const { size } = measures;
  const overflow = measures.overflow;
  lines.push(
    'page: height ' +
      px(size.height) +
      ', viewport ' +
      size.viewportWidth +
      'x' +
      size.viewportHeight +
      (overflow
        ? ', overflow ' +
          (size.width > size.viewportWidth
            ? size.width +
              'px wide' +
              (overflow.offenders.length
                ? ' (' +
                  overflow.offenders
                    .map((o) => o.selector + ' by ' + o.overshoot + 'px')
                    .join(', ') +
                  ')'
                : '')
            : 'none')
        : ''),
  );
  if (measures.firstScreen)
    lines.push(firstScreenLine(measures.firstScreen, options.width));
  lines.push('sections (' + measures.sections.length + '):');
  for (const section of measures.sections) {
    const { box, background } = section;
    lines.push(
      '  ' +
        section.index +
        ' ' +
        section.selector +
        '  y=' +
        box.y +
        ' ' +
        box.width +
        'x' +
        box.height +
        '  bg ' +
        background.colour +
        (background.image ? ' (+image or gradient)' : ''),
    );
    if (section.headings.length === 0) lines.push('      (no heading)');
    for (const heading of section.headings)
      lines.push(
        '      ' +
          heading.tag +
          ' "' +
          heading.text +
          '" ' +
          heading.fontSize +
          '/' +
          heading.fontWeight,
      );
  }
  const { controls } = measures;
  lines.push(
    'controls: ' +
      controls.checked +
      ' checked, ' +
      controls.covered.length +
      ' covered, ' +
      controls.sizes.filter(
        (entry) =>
          entry.width < minTarget(options.width) ||
          entry.height < minTarget(options.width),
      ).length +
      ' under ' +
      minTarget(options.width) +
      'x' +
      minTarget(options.width) +
      ', ' +
      controls.skipped +
      ' hidden or skipped',
  );
  lines.push(
    'text: ' +
      measures.coveredText.checked +
      ' checked, ' +
      measures.coveredText.covered.length +
      ' covered',
  );
  lines.push(
    'states: ' +
      measures.states.length +
      ' explored' +
      (measures.states.length
        ? ' (' + measures.states.map((state) => state.label).join(', ') + ')'
        : '') +
      ', ' +
      measures.stateSkips.length +
      ' skipped',
  );
  if (measures.focus) {
    lines.push('focus order (first ' + FOCUS_STOPS + ' Tab stops):');
    for (const stop of measures.focus)
      lines.push(
        '  ' +
          stop.order +
          ' ' +
          stop.selector +
          (stop.label ? ' "' + stop.label + '"' : '') +
          inSection(stop.section) +
          (stop.indicator ? '' : '  [no visible focus change]'),
      );
    if (measures.focus.length === 0) lines.push('  (nothing takes focus)');
  }
  if (measures.motion) {
    lines.push(
      'animations seen in the first ' +
        MOTION_WINDOW_MS / 1000 +
        ' s (' +
        measures.motion.animations.length +
        '):',
    );
    // Animations that read the same (the library gives each button the same ones) are one line, counted.
    const counted = new Map();
    for (const animation of measures.motion.animations) {
      const line = animationLine(animation);
      counted.set(line, (counted.get(line) ?? 0) + 1);
    }
    for (const [line, count] of counted)
      lines.push('  ' + (count > 1 ? count + ' x ' : '') + line);
    if (measures.motion.animations.length === 0) lines.push('  (none)');
    const moving = measures.motion.tracks.length;
    lines.push(
      'motion sampled on ' +
        moving +
        ' animated element' +
        (moving === 1 ? '' : 's') +
        ' every 50 ms',
    );
    const reduced = measures.reduced.animations.filter(
      (animation) => animation.state === 'running',
    ).length;
    lines.push(
      'under prefers-reduced-motion: reduce, ' +
        reduced +
        ' animation' +
        (reduced === 1 ? '' : 's') +
        ' still running',
    );
  }
  if (filmstrip) lines.push('filmstrip: ' + filmstrip);
  return lines;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  let probe;
  try {
    probe = await probeProject(options);
  } catch (error) {
    console.error('probe error: ' + error.message);
    process.exit(INFRASTRUCTURE_EXIT);
  }
  if (options.json)
    console.log(
      JSON.stringify(
        { ...probe, lines: findingLines(probe.findings) },
        null,
        2,
      ),
    );
  else console.log(formatReport(probe));
  process.exitCode = probe.findings.some((finding) => finding.level === 'FAIL')
    ? 1
    : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
