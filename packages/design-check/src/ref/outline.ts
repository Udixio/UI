// The outline of a reference page: the rule (selectTopBlocks, blocksToCrop) on plain data, then the reading of a page in the
// browser (readOutline). A block is a visible child of the page's main element, or a footer or a section outside it; with no
// main, a visible child of the body. A region that spans most of the page is a wrapper, not a block: the rule reads down into
// it, and its own children are the blocks. An overlay (a dialog, a cookie banner, a fixed element, a short sticky bar) is never
// a block. The header is the page's own: the first header that is not inside a main, a section or an article. Ported from the
// lab's reference-outline.mjs, whose wrapper rule only went down through a lone child.
import type { Page } from 'playwright-core';

// A block shorter than this is not a block: a rule, a spacer.
export const MIN_BLOCK_HEIGHT = 40;
// A node at least this share of the document high spans the page: a wrapper, which the rule reads down into.
export const SPANNING_RATIO = 0.9;
// A sticky element shorter than this share of the viewport's height is a bar, an overlay; a taller one is a section.
export const STICKY_BAR_RATIO = 0.25;
export const MAX_CLASS_LENGTH = 80;
export const MAX_HEADING_LENGTH = 80;

/** An element of the page as the rule reads it: its box in CSS pixels of the full page, and what it holds. */
export interface OutlineNode {
  readonly tag: string;
  readonly id: string;
  readonly className: string;
  readonly top: number;
  readonly height: number;
  readonly headingText: string;
  readonly textLength: number;
  readonly hasNav: boolean;
  readonly isHeader: boolean;
  /** The visible children that are not overlays, read for a node that spans the page; empty otherwise. */
  readonly children: readonly OutlineNode[];
}

/** The data the rule reads from a page: the regions of the page in their order, its header, and the height of the document. */
export interface OutlineData {
  /** The top regions of the page, in its order: the blocks of the main, with the footers and sections outside it; the children of the body when there is no main. */
  readonly regions: readonly OutlineNode[];
  readonly header: OutlineNode | null;
  readonly documentHeight: number;
}

/** One block of the outline: index 0 is the header when the page has one, and the blocks follow in the page's order. */
export interface OutlineEntry {
  readonly index: number;
  readonly header: boolean;
  readonly tag: string;
  readonly id: string;
  readonly class: string;
  readonly top: number;
  readonly height: number;
  readonly heading: string;
  readonly textLength: number;
}

/** The ratios the page is read with, given to the page: the rule's own. */
export interface OutlineReading {
  readonly spanningRatio: number;
  readonly stickyBarRatio: number;
}

const isTall = (node: OutlineNode): boolean => node.height >= MIN_BLOCK_HEIGHT;

const spansPage = (node: OutlineNode, documentHeight: number): boolean =>
  node.height >= SPANNING_RATIO * documentHeight;

// The blocks of the given nodes, in order: a node that spans the page and has a tall child is a wrapper, and gives way to
// its own blocks, down through every wrapper; any other node is a block as it is.
function blocksIn(
  nodes: readonly OutlineNode[],
  documentHeight: number,
): OutlineNode[] {
  return nodes.flatMap((node) =>
    spansPage(node, documentHeight) && node.children.some(isTall)
      ? blocksIn(node.children, documentHeight)
      : [node],
  );
}

/**
 * The outline of a page's data. The header is the page's header when it is tall enough, else the first tall block that
 * is marked as the header, else the first tall block that holds a navigation (a footer never does); with none, the outline
 * starts at the first block. The header is entry 0.
 */
export function selectTopBlocks({
  regions,
  header,
  documentHeight,
}: OutlineData): OutlineEntry[] {
  const blocks = blocksIn(regions, documentHeight).filter(isTall);
  const candidates: (OutlineNode | null)[] = [
    header,
    ...blocks.filter((node) => node.isHeader),
    // A footer may hold a navigation, but it ends the page: it is never taken for the header.
    ...blocks.filter((node) => node.hasNav && node.tag !== 'footer'),
  ];
  const head =
    candidates.find(
      (node): node is OutlineNode => node !== null && isTall(node),
    ) ?? null;
  const rest = blocks.filter((node) => node !== head && !node.isHeader);
  const nodes = head ? [head, ...rest] : rest;
  return nodes.map((node, index) => ({
    index,
    header: node === head,
    tag: node.tag,
    id: node.id,
    class: node.className.slice(0, MAX_CLASS_LENGTH),
    top: node.top,
    height: node.height,
    heading: node.headingText.slice(0, MAX_HEADING_LENGTH),
    textLength: node.textLength,
  }));
}

/** The entries to cut from the page for a count of blocks: the header, and the first count blocks after it (Infinity: all). */
export function blocksToCrop(
  outline: readonly OutlineEntry[],
  count: number,
): OutlineEntry[] {
  const headers = outline.filter((entry) => entry.header);
  const blocks = outline.filter((entry) => !entry.header).slice(0, count);
  return [...headers, ...blocks];
}

// Runs in the page, so it is self-contained: it reads the plain data that selectTopBlocks reads, the ratios of the reading as
// its argument. The header is the first visible header that is not inside a main, a section or an article. The regions are the
// visible children of the first visible main, with the footers and the sections outside that main, in the page's order; with
// no main, the visible children of the body. The rule reads down into the children of any region that spans the page. An
// overlay (a dialog, a fixed element, a short sticky bar, one marked as a dialog) is left out.
function collectOutlineData({
  spanningRatio,
  stickyBarRatio,
}: OutlineReading): OutlineData {
  const scrollY = window.scrollY;
  const documentHeight = document.documentElement.scrollHeight;
  const boxOf = (element: Element): { top: number; height: number } | null => {
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return { top: rect.top + scrollY, height: rect.height };
  };
  const isOverlay = (element: Element): boolean => {
    const { position } = getComputedStyle(element);
    const role = element.getAttribute('role') ?? '';
    const box = boxOf(element);
    const isStickyBar =
      position === 'sticky' &&
      box !== null &&
      box.height < stickyBarRatio * window.innerHeight;
    return (
      position === 'fixed' ||
      isStickyBar ||
      element.tagName === 'DIALOG' ||
      role === 'dialog' ||
      role === 'alertdialog' ||
      element.getAttribute('aria-modal') === 'true'
    );
  };
  const blockChildren = (element: Element): Element[] =>
    [...element.children].filter(
      (child) => boxOf(child) !== null && !isOverlay(child),
    );
  const describe = (element: Element, header: Element | null): OutlineNode => {
    const box = boxOf(element) ?? { top: 0, height: 0 };
    const tag = element.tagName.toLowerCase();
    const heading = element.querySelector('h1, h2, h3, h4, h5, h6');
    // innerText is absent on SVG elements.
    const text = ((element as HTMLElement).innerText || '')
      .replace(/\s+/g, ' ')
      .trim();
    const spans = box.height >= spanningRatio * documentHeight;
    return {
      tag,
      id: element.id,
      className: element.getAttribute('class') || '',
      top: box.top,
      height: box.height,
      headingText: heading
        ? (heading.textContent ?? '').replace(/\s+/g, ' ').trim()
        : '',
      textLength: text.length,
      hasNav: tag === 'nav' || element.querySelector('nav') !== null,
      isHeader: element === header,
      children: spans
        ? blockChildren(element).map((child) => describe(child, header))
        : [],
    };
  };
  // A header is the page's own unless it is inside a main, a section or an article.
  const isPageLevel = (element: Element): boolean =>
    !element.parentElement?.closest('main, section, article');
  const header =
    [...document.querySelectorAll('header')].find(
      (element) => boxOf(element) !== null && isPageLevel(element),
    ) ?? null;
  const main =
    [...document.querySelectorAll('main')].find(
      (element) => boxOf(element) !== null,
    ) ?? null;
  // The footers and the sections outside the main: the topmost of them, and not one that holds the main.
  const outsideMain = (mainElement: Element): Element[] => {
    const candidates = [...document.querySelectorAll('footer, section')].filter(
      (element) =>
        !mainElement.contains(element) &&
        !element.contains(mainElement) &&
        boxOf(element) !== null &&
        !isOverlay(element),
    );
    return candidates.filter(
      (element) =>
        !candidates.some(
          (other) => other !== element && other.contains(element),
        ),
    );
  };
  // The page's order. A region of the main and a region outside it never hold one another.
  const inPageOrder = (a: Element, b: Element): number =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  const regionElements =
    main === null
      ? blockChildren(document.body)
      : [...blockChildren(main), ...outsideMain(main)].sort(inPageOrder);
  return {
    regions: regionElements.map((element) => describe(element, header)),
    header: header ? describe(header, header) : null,
    documentHeight,
  };
}

/** The outline of the page as it is now. Its boxes are in page coordinates, whatever the scroll position. */
export async function readOutline(page: Page): Promise<OutlineEntry[]> {
  const reading: OutlineReading = {
    spanningRatio: SPANNING_RATIO,
    stickyBarRatio: STICKY_BAR_RATIO,
  };
  return selectTopBlocks(await page.evaluate(collectOutlineData, reading));
}
