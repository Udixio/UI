// What probe looks for in the composition of a page, in the page: a large zone of a section that holds nothing, the empty
// column of a two-column row, and a figure or product view too narrow for its labels. inspectComposition is serialised
// and sent to the page (page.evaluate), so it is self-contained; it needs the in-page probe (probe-page.mjs) for the scope
// and the section numbers. The Node side (compositionFindings) decides what is a finding.

// The widths from which a page is read as a desktop (Tailwind's lg): the empty zones are looked for there only, a
// phone's single column has no side to leave empty.
export const DESKTOP_MIN_WIDTH = 1024;
// The empty zones are found on a grid of squares of this many CSS pixels.
export const EMPTY_ZONE_CELL = 8;
// A zone is a finding when it is taller than this many CSS pixels and covers more than this share of the content area
// of its section (its box without its padding).
export const EMPTY_ZONE_MIN_HEIGHT = 120;
export const EMPTY_ZONE_MIN_SHARE = 0.15;
// A view is an element with a border or a shadow, a corner radius of at least this many CSS pixels and at least this
// many texts; its labels are the texts of at most LABEL_MAX_WORDS words, and the view is too narrow when more than
// VIEW_WRAP_SHARE of them, or at least VIEW_WRAP_MIN_COUNT, wrap over two lines.
export const VIEW_MIN_RADIUS = 12;
export const VIEW_MIN_TEXTS = 4;
export const LABEL_MAX_WORDS = 3;
export const VIEW_WRAP_SHARE = 0.2;
export const VIEW_WRAP_MIN_COUNT = 2;
// A kind of finding stops being listed after this many entries.
export const COMPOSITION_MAX_ENTRIES = 20;
// A framed view (a product view, a card, a framed scene) is an element of at least this many CSS pixels, with the corner
// radius of a view and a border, a shadow or a background that is not its parent's. Its empty zones are looked for in its
// content box: one is a finding when it is taller than VIEW_ZONE_MIN_HEIGHT and covers more than VIEW_ZONE_MIN_SHARE of it.
export const FRAMED_VIEW_MIN_WIDTH = 240;
export const FRAMED_VIEW_MIN_HEIGHT = 200;
export const VIEW_ZONE_MIN_HEIGHT = 100;
export const VIEW_ZONE_MIN_SHARE = 0.11;
// A column of a two-column layout (two boxes side by side, with no third box beside them) is empty when its content ends
// more than this share of the height of the row, and more than this many CSS pixels, above the content of the other one.
export const EMPTY_COLUMN_MIN_SHARE = 0.3;
export const EMPTY_COLUMN_MIN_GAP = 160;
// The title of a framed view is a heading of at most this many words; it is too narrow when it wraps.
export const TITLE_MAX_WORDS = 8;
// What is content besides the texts: the media and the controls.
export const MEDIA_SELECTOR =
  'img, svg, canvas, video, picture, iframe, input:not([type="hidden"]), select, textarea';
export const CONTROL_SELECTOR =
  'a[href], button, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"]';

export const COMPOSITION_OPTIONS = {
  cell: EMPTY_ZONE_CELL,
  minHeight: EMPTY_ZONE_MIN_HEIGHT,
  minShare: EMPTY_ZONE_MIN_SHARE,
  viewMinRadius: VIEW_MIN_RADIUS,
  viewMinTexts: VIEW_MIN_TEXTS,
  labelMaxWords: LABEL_MAX_WORDS,
  wrapShare: VIEW_WRAP_SHARE,
  wrapMinCount: VIEW_WRAP_MIN_COUNT,
  maxEntries: COMPOSITION_MAX_ENTRIES,
  framedViewMinWidth: FRAMED_VIEW_MIN_WIDTH,
  framedViewMinHeight: FRAMED_VIEW_MIN_HEIGHT,
  viewZoneMinHeight: VIEW_ZONE_MIN_HEIGHT,
  viewZoneMinShare: VIEW_ZONE_MIN_SHARE,
  emptyColumnMinShare: EMPTY_COLUMN_MIN_SHARE,
  emptyColumnMinGap: EMPTY_COLUMN_MIN_GAP,
  titleMaxWords: TITLE_MAX_WORDS,
  mediaSelector: MEDIA_SELECTOR,
  controlSelector: CONTROL_SELECTOR,
};

// In the page: the composition findings of the scope (a --section value, or a CSS selector; the whole page by
// default). emptyZones tells whether to look for empty zones. Resolves
// { emptyZones: [{ section, width, height, x, y, nearest }], viewZones: [{ view, section, width, height, x, y, nearest }],
//   columnZones: [{ section, column, width, height, x, y, nearest }],
//   compressedViews: [{ selector, section, labels, wrapped, examples } or { selector, section, title }] }:
// the largest empty zone of each section that has one (x and y are page coordinates), the largest one of each framed
// view that has one, the empty column of each two-column row that has one, and the views too narrow (by their labels,
// or by their title).
export function inspectComposition({
  scope: scopeSpec = null,
  emptyZones,
  cell,
  minHeight,
  minShare,
  viewMinRadius,
  viewMinTexts,
  labelMaxWords,
  wrapShare,
  wrapMinCount,
  maxEntries,
  framedViewMinWidth,
  framedViewMinHeight,
  viewZoneMinHeight,
  viewZoneMinShare,
  emptyColumnMinShare,
  emptyColumnMinGap,
  titleMaxWords,
  mediaSelector,
  controlSelector,
}) {
  const probe = window.__probe;
  const root = probe.scopeRoot(scopeSpec) ?? document.body;
  const clean = (text) => text.replace(/\s+/g, ' ').trim();
  const px = (value) => parseFloat(value) || 0;
  const SKIPPED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  const visible = (element) =>
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const insideSvg = (element) =>
    element.closest('svg') !== null && element.closest('svg') !== element;
  const found = {
    emptyZones: [],
    viewZones: [],
    compressedViews: [],
    columnZones: [],
  };

  // The visible texts of an element, and the boxes of the lines of a text, its spaces around left out.
  const range = document.createRange();
  const lineRects = (node) => {
    const text = node.textContent;
    const start = text.search(/\S/);
    if (start < 0) return [];
    range.setStart(node, start);
    range.setEnd(node, text.search(/\s*$/));
    return [...range.getClientRects()].filter(
      (rect) => rect.width >= 1 && rect.height >= 1,
    );
  };
  const textsOf = (element) => {
    const texts = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || SKIPPED.has(parent.tagName) || !node.textContent.trim())
        continue;
      if (parent instanceof SVGElement || !visible(parent)) continue;
      texts.push(node);
    }
    return texts;
  };

  // ----- The content of the page: its texts line by line, its media and controls, and the elements with a
  // background image or gradient (a decorative field counts as content), each with the name it has in a finding.
  // Read on the whole page, once: a decoration may be drawn under a section by an element outside it.
  let content = null;
  const pageContent = () => {
    if (content) return content;
    content = [];
    for (const node of textsOf(document.body)) {
      const name = '"' + clean(node.textContent).slice(0, 40) + '"';
      for (const rect of lineRects(node))
        content.push({ rect, name, element: node.parentElement });
    }
    for (const element of document.body.querySelectorAll('*')) {
      if (SKIPPED.has(element.tagName) || insideSvg(element)) continue;
      const decorated = getComputedStyle(element).backgroundImage !== 'none';
      if (
        !decorated &&
        !element.matches(mediaSelector + ', ' + controlSelector)
      )
        continue;
      if (!visible(element)) continue;
      const text = clean(element.innerText ?? '').slice(0, 40);
      const name = text ? '"' + text + '"' : probe.describe(element);
      for (const rect of element.getClientRects())
        if (rect.width > 0 && rect.height > 0)
          content.push({ rect, name, element });
    }
    return content;
  };

  // ----- The largest empty zone of an element (a section, or a framed view), in its content box. The content that
  // contains the element (its own background, its ancestors') is not content of it.
  const emptiestZone = (section, { minHeight, minShare, isView }) => {
    const box = section.getBoundingClientRect();
    const style = getComputedStyle(section);
    const left = box.left + px(style.borderLeftWidth) + px(style.paddingLeft);
    const right =
      box.right - px(style.borderRightWidth) - px(style.paddingRight);
    const top = box.top + px(style.borderTopWidth) + px(style.paddingTop);
    const bottom =
      box.bottom - px(style.borderBottomWidth) - px(style.paddingBottom);
    const cols = Math.floor((right - left) / cell);
    const rows = Math.floor((bottom - top) / cell);
    if (cols <= 0 || rows <= 0) return null;
    // What is content, each with the name it has in a finding.
    const obstacles = [];
    for (const item of pageContent()) {
      const { rect } = item;
      if (isView && item.element.contains(section)) continue;
      if (
        rect.right <= left ||
        rect.left >= right ||
        rect.bottom <= top ||
        rect.top >= bottom
      )
        continue;
      obstacles.push({
        left: Math.max(rect.left, left),
        right: Math.min(rect.right, right),
        top: Math.max(rect.top, top),
        bottom: Math.min(rect.bottom, bottom),
        name: item.name,
      });
    }
    const blocked = new Uint8Array(cols * rows);
    for (const obstacle of obstacles) {
      const first = Math.max(0, Math.floor((obstacle.left - left) / cell));
      const last = Math.min(
        cols - 1,
        Math.ceil((obstacle.right - left) / cell) - 1,
      );
      const above = Math.max(0, Math.floor((obstacle.top - top) / cell));
      const below = Math.min(
        rows - 1,
        Math.ceil((obstacle.bottom - top) / cell) - 1,
      );
      for (let row = above; row <= below; row++)
        for (let col = first; col <= last; col++) blocked[row * cols + col] = 1;
    }
    // The largest rectangle of free squares taller than minHeight: the histogram of free squares above each row.
    const minRows = Math.floor(minHeight / cell) + 1;
    const heights = new Int32Array(cols);
    let best = null;
    const consider = (height, first, width, bottomRow) => {
      if (height < minRows || width === 0) return;
      if (best === null || height * width > best.height * best.width)
        best = { height, width, first, top: bottomRow - height + 1 };
    };
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++)
        heights[col] = blocked[row * cols + col] ? 0 : heights[col] + 1;
      const stack = [];
      for (let col = 0; col <= cols; col++) {
        const height = col === cols ? 0 : heights[col];
        let start = col;
        while (stack.length > 0 && stack[stack.length - 1].height >= height) {
          const popped = stack.pop();
          consider(popped.height, popped.start, col - popped.start, row);
          start = popped.start;
        }
        stack.push({ height, start });
      }
    }
    if (best === null) return null;
    const zone = {
      left: left + best.first * cell,
      top: top + best.top * cell,
      width: best.width * cell,
      height: best.height * cell,
    };
    if (zone.width * zone.height <= minShare * (right - left) * (bottom - top))
      return null;
    // The content nearest to the zone.
    let nearest = null;
    let distance = Infinity;
    for (const obstacle of obstacles) {
      const across = Math.max(
        0,
        obstacle.left - (zone.left + zone.width),
        zone.left - obstacle.right,
      );
      const down = Math.max(
        0,
        obstacle.top - (zone.top + zone.height),
        zone.top - obstacle.bottom,
      );
      if (Math.hypot(across, down) < distance) {
        distance = Math.hypot(across, down);
        nearest = obstacle.name;
      }
    }
    return { zone, nearest };
  };
  if (emptyZones)
    for (const { index } of probe.sections(scopeSpec)) {
      if (found.emptyZones.length >= maxEntries) break;
      const section = probe.scopeRoot(index);
      if (!section || section.matches('header, footer, nav')) continue;
      const result = emptiestZone(section, {
        minHeight,
        minShare,
        isView: false,
      });
      if (!result) continue;
      found.emptyZones.push({
        section: index,
        width: Math.round(result.zone.width),
        height: Math.round(result.zone.height),
        x: Math.round(result.zone.left + scrollX),
        y: Math.round(result.zone.top + scrollY),
        nearest: result.nearest,
      });
    }

  // ----- A view whose labels wrap.
  const hasBorder = (style) =>
    ['Top', 'Right', 'Bottom', 'Left'].some(
      (side) =>
        px(style['border' + side + 'Width']) > 0 &&
        style['border' + side + 'Style'] !== 'none' &&
        style['border' + side + 'Color'] !== 'rgba(0, 0, 0, 0)',
    );
  // A shadow that is painted: one layer with an offset, a blur or a spread, and a colour that is not transparent.
  const hasShadow = (style) => {
    if (style.boxShadow === 'none') return false;
    return style.boxShadow.split(/,(?![^(]*\))/).some((layer) => {
      const colour = layer.match(/[a-z]+\([^)]*\)/)?.[0] ?? '';
      const transparent =
        /^rgba\(.*,\s*0\)$/.test(colour) || /\/\s*0(\.0+)?%?\)$/.test(colour);
      const lengths = layer.replace(colour, '').match(/-?\d*\.?\d+px/g) ?? [];
      return !transparent && lengths.some((length) => px(length) !== 0);
    });
  };
  const countLines = (rects) => {
    const tops = rects
      .map((rect) => [rect.top, rect.height])
      .sort((a, b) => a[0] - b[0]);
    let lines = 0;
    let last = null;
    for (const [top, height] of tops) {
      if (last === null || top - last > height / 3) lines++;
      last = top;
    }
    return lines;
  };
  // ----- The framed views: the largest empty zone of each, in its content box.
  const effectiveBackground = (element) => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      const colour = getComputedStyle(node).backgroundColor;
      if (!/^rgba\(.*,\s*0\)$/.test(colour) && colour !== 'transparent')
        return colour;
    }
    return null;
  };
  const framedViews = [];
  for (const element of root.querySelectorAll('*')) {
    if (SKIPPED.has(element.tagName) || insideSvg(element)) continue;
    if (element.closest('header, footer, nav')) continue;
    const style = getComputedStyle(element);
    const radius = style.borderTopLeftRadius;
    if (px(radius) < viewMinRadius || radius.endsWith('%')) continue;
    const box = element.getBoundingClientRect();
    if (box.width < framedViewMinWidth || box.height < framedViewMinHeight)
      continue;
    const ownBackground =
      style.backgroundImage !== 'none' ||
      (!/^rgba\(.*,\s*0\)$/.test(style.backgroundColor) &&
        style.backgroundColor !== 'transparent' &&
        style.backgroundColor !== effectiveBackground(element));
    if (!hasBorder(style) && !hasShadow(style) && !ownBackground) continue;
    if (!visible(element)) continue;
    framedViews.push(element);
  }
  if (emptyZones)
    for (const view of framedViews) {
      if (found.viewZones.length >= maxEntries) break;
      const result = emptiestZone(view, {
        minHeight: viewZoneMinHeight,
        minShare: viewZoneMinShare,
        isView: true,
      });
      if (!result) continue;
      found.viewZones.push({
        view: probe.describe(view),
        section: probe.sectionOf(view),
        width: Math.round(result.zone.width),
        height: Math.round(result.zone.height),
        x: Math.round(result.zone.left + scrollX),
        y: Math.round(result.zone.top + scrollY),
        nearest: result.nearest,
      });
    }

  // ----- A column of a two-column layout that ends well above the other one. A row is two boxes side by side in one
  // parent, with no third box beside them; the zone is the column's width, from the end of its content down to the end of
  // the other column's content. A column with no content at all is a spacer, not a column of the layout.
  if (emptyZones) {
    const contentEnd = (element) => {
      let end = null;
      for (const item of pageContent())
        if (
          element.contains(item.element) &&
          (end === null || item.rect.bottom > end.bottom)
        )
          end = { bottom: item.rect.bottom, nearest: item.name };
      return end;
    };
    const beside = (a, b) =>
      (a.right <= b.left + 1 || b.right <= a.left + 1) &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >
        0.5 * Math.min(a.height, b.height);
    const overlapArea = (a, b) =>
      Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
      Math.max(
        0,
        Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
      );
    const reported = [...found.emptyZones, ...found.viewZones];
    for (const parent of [root, ...root.querySelectorAll('*')]) {
      if (found.columnZones.length >= maxEntries) break;
      if (
        parent instanceof SVGElement ||
        SKIPPED.has(parent.tagName) ||
        parent.closest('header, footer, nav')
      )
        continue;
      const children = [...parent.children].filter((child) => {
        const box = child.getBoundingClientRect();
        // In the flow: an absolutely positioned overlay (a pin, a badge) is not a column of the layout.
        return (
          (!(child instanceof SVGElement) || child.tagName === 'svg') &&
          !SKIPPED.has(child.tagName) &&
          ['static', 'relative', 'sticky'].includes(
            getComputedStyle(child).position,
          ) &&
          box.width > 0 &&
          box.height > 0 &&
          visible(child)
        );
      });
      const boxes = children.map((child) => child.getBoundingClientRect());
      for (let i = 0; i < children.length; i++)
        for (let j = i + 1; j < children.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          if (!beside(a, b)) continue;
          // Exactly two boxes make the row: a third one beside either of them makes a row of more columns.
          const row = children.filter(
            (_, k) =>
              k === i || k === j || beside(boxes[k], a) || beside(boxes[k], b),
          );
          if (row.length !== 2) continue;
          const columns = [i, j].map((k) => ({
            element: children[k],
            box: boxes[k],
            content: contentEnd(children[k]),
          }));
          if (columns.some((column) => column.content === null)) continue;
          const rowHeight =
            Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top);
          const limit = Math.max(
            emptyColumnMinShare * rowHeight,
            emptyColumnMinGap,
          );
          for (const [column, other] of [
            [columns[0], columns[1]],
            [columns[1], columns[0]],
          ]) {
            const gap = other.content.bottom - column.content.bottom;
            if (gap <= limit) continue;
            const zone = {
              section: probe.sectionOf(column.element),
              column: probe.describe(column.element),
              width: Math.round(column.box.width),
              height: Math.round(gap),
              x: Math.round(column.box.left + scrollX),
              y: Math.round(column.content.bottom + scrollY),
              nearest: column.content.nearest,
            };
            // The void of a zone already reported (of the section, or of a framed view) is not reported twice.
            const same = reported.some(
              (zoneReported) =>
                zoneReported.section === zone.section &&
                overlapArea(zone, zoneReported) >
                  0.5 * zone.width * zone.height,
            );
            if (!same && found.columnZones.length < maxEntries)
              found.columnZones.push(zone);
          }
        }
    }
  }

  // ----- The title of a framed view that wraps: a heading of the view, or the largest text of its top bar.
  const owns = (view, element) =>
    framedViews.findLast((other) => other.contains(element)) === view;
  const titleCandidates = (view) => {
    const candidates = [];
    for (const heading of view.querySelectorAll(
      'h1, h2, h3, h4, h5, h6, [role="heading"]',
    ))
      if (owns(view, heading) && visible(heading)) {
        const nodes = textsOf(heading);
        if (nodes.length > 0)
          candidates.push({ text: clean(heading.textContent), nodes });
      }
    const bar =
      view.querySelector('header, [role="toolbar"], [role="banner"]') ??
      view.firstElementChild;
    if (bar && owns(view, bar)) {
      let largest = null;
      for (const node of textsOf(bar))
        if (
          largest === null ||
          px(getComputedStyle(node.parentElement).fontSize) >
            px(getComputedStyle(largest.parentElement).fontSize)
        )
          largest = node;
      if (largest)
        candidates.push({ text: clean(largest.textContent), nodes: [largest] });
    }
    return candidates;
  };
  for (const view of framedViews) {
    if (found.compressedViews.length >= maxEntries) break;
    const wrapping = titleCandidates(view).find(
      ({ text, nodes }) =>
        text.split(' ').length <= titleMaxWords &&
        countLines(nodes.flatMap(lineRects)) > 1,
    );
    if (wrapping)
      found.compressedViews.push({
        selector: probe.describe(view),
        section: probe.sectionOf(view),
        title: wrapping.text,
      });
  }

  const views = [];
  for (const element of root.querySelectorAll('*')) {
    if (found.compressedViews.length >= maxEntries) break;
    if (SKIPPED.has(element.tagName) || insideSvg(element)) continue;
    // A view inside a view that was reported is part of it.
    if (views.some((view) => view.contains(element))) continue;
    const style = getComputedStyle(element);
    const radius = style.borderTopLeftRadius;
    if (px(radius) < viewMinRadius || radius.endsWith('%')) continue;
    if (!hasBorder(style) && !hasShadow(style)) continue;
    if (!visible(element)) continue;
    const texts = textsOf(element);
    if (texts.length < viewMinTexts) continue;
    const labels = texts.filter(
      (node) => clean(node.textContent).split(' ').length <= labelMaxWords,
    );
    const wrapped = labels.filter((node) => countLines(lineRects(node)) > 1);
    if (
      labels.length === 0 ||
      (wrapped.length <= wrapShare * labels.length &&
        wrapped.length < wrapMinCount)
    )
      continue;
    views.push(element);
    found.compressedViews.push({
      selector: probe.describe(element),
      section: probe.sectionOf(element),
      labels: labels.length,
      wrapped: wrapped.length,
      examples: wrapped.slice(0, 3).map((node) => clean(node.textContent)),
    });
  }
  return found;
}

// The findings of what inspectComposition read: WARN empty-zone and WARN compressed-view.
export function compositionFindings(composition) {
  const findings = [];
  for (const zone of composition?.emptyZones ?? [])
    findings.push({
      level: 'WARN',
      kind: 'empty-zone',
      where: 'section ' + zone.section,
      detail:
        'empty zone ' +
        zone.width +
        'x' +
        zone.height +
        ' at ' +
        zone.x +
        ',' +
        zone.y +
        ' beside ' +
        zone.nearest,
    });
  for (const zone of composition?.viewZones ?? [])
    findings.push({
      level: 'WARN',
      kind: 'empty-zone',
      where: zone.section ? 'section ' + zone.section : zone.view,
      detail:
        'empty zone ' +
        zone.width +
        'x' +
        zone.height +
        ' inside ' +
        zone.view +
        (zone.section ? ' (section ' + zone.section + ')' : '') +
        ' at ' +
        zone.x +
        ',' +
        zone.y +
        ' beside ' +
        zone.nearest,
    });
  for (const zone of composition?.columnZones ?? [])
    findings.push({
      level: 'WARN',
      kind: 'empty-zone',
      where: zone.section ? 'section ' + zone.section : zone.column,
      detail:
        'empty zone ' +
        zone.width +
        'x' +
        zone.height +
        ' at ' +
        zone.x +
        ',' +
        zone.y +
        ' beside ' +
        zone.nearest +
        ': the other column of its two-column row ends ' +
        zone.height +
        'px lower',
    });
  for (const view of composition?.compressedViews ?? [])
    findings.push({
      level: 'WARN',
      kind: 'compressed-view',
      where:
        view.selector + (view.section ? ' (section ' + view.section + ')' : ''),
      detail: view.title
        ? 'view ' +
          view.selector +
          ' is too narrow: its title wraps ("' +
          view.title +
          '")'
        : 'view ' +
          view.selector +
          ' is too narrow: ' +
          view.wrapped +
          ' of ' +
          view.labels +
          ' labels wrap (' +
          view.examples.map((text) => '"' + text + '"').join(', ') +
          ')',
    });
  return findings;
}
