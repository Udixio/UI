// The outline of a reference page: its header and its top blocks, in order. The rule (selectTopBlocks) is pure
// and works on plain data; readOutline reads that data from the page in the browser.
//
// A node of the data: { tag, id, className, top, height, headingText, textLength, hasNav, isHeader, children }
// where top and height are in CSS pixels of the full page, children are the visible element children.

// A block shorter than this is not a block (a rule, a spacer).
export const MIN_BLOCK_HEIGHT = 40;
// A lone visible child at least this share of the page is a wrapper: the outline goes down into it.
export const SPANNING_RATIO = 0.9;
export const MAX_CLASS_LENGTH = 80;
export const MAX_HEADING_LENGTH = 80;

const isTall = (node) => node.height >= MIN_BLOCK_HEIGHT;

// The children of the container, or of the wrapper a lone spanning child makes, down as far as it goes.
function blocksBelow(container, documentHeight) {
  let node = container;
  while (
    node.children.length === 1 &&
    node.children[0].height >= SPANNING_RATIO * documentHeight
  )
    node = node.children[0];
  return node.children;
}

// The outline of a page from its data: { container, header, documentHeight }. The header is the given
// header, else a block marked as the header, else the first block holding a navigation; when there is none,
// the outline starts at the first block. Each entry: { index, header, tag, id, class, top, height, heading,
// textLength }, the header being index 0.
export function selectTopBlocks({ container, header = null, documentHeight }) {
  const blocks = blocksBelow(container, documentHeight).filter(isTall);
  const head =
    [
      header,
      ...blocks.filter((node) => node.isHeader),
      ...blocks.filter((node) => node.hasNav),
    ].find((node) => node && isTall(node)) ?? null;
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

// The entries to cut from the page for a count of blocks: the header, and the first count blocks after it.
export function blocksToCrop(outline, count) {
  const headers = outline.filter((entry) => entry.header);
  const blocks = outline.filter((entry) => !entry.header).slice(0, count);
  return [...headers, ...blocks];
}

// Runs in the page, so it is self-contained: the plain data selectTopBlocks reads. The header is the first
// visible header element, the container the first visible main (else body). The children of a node are read
// with it when it has to be: the descent goes into a lone child, so a node with one visible child has its
// children read too, down the whole chain of lone children; the children of a node with several are read as
// blocks, without their own children, which the rule never needs.
function collectOutlineData() {
  const scrollY = window.scrollY;
  const boxOf = (element) => {
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return { top: rect.top + scrollY, height: rect.height };
  };
  const visibleChildren = (element) =>
    [...element.children].filter((child) => boxOf(child) !== null);
  const describe = (element, withChildren, header) => {
    const box = boxOf(element);
    const kids = visibleChildren(element);
    const heading = element.querySelector('h1, h2, h3, h4, h5, h6');
    // innerText is absent on SVG elements.
    const text = (element.innerText || '').replace(/\s+/g, ' ').trim();
    return {
      tag: element.tagName.toLowerCase(),
      id: element.id,
      className: element.getAttribute('class') || '',
      top: box.top,
      height: box.height,
      headingText: heading
        ? heading.textContent.replace(/\s+/g, ' ').trim()
        : '',
      textLength: text.length,
      hasNav:
        element.tagName.toLowerCase() === 'nav' ||
        element.querySelector('nav') !== null,
      isHeader: element === header,
      children: withChildren
        ? kids.map((child) => describe(child, kids.length === 1, header))
        : [],
    };
  };
  const header =
    [...document.querySelectorAll('header')].find(
      (element) => boxOf(element) !== null,
    ) ?? null;
  const main =
    [...document.querySelectorAll('main')].find(
      (element) => boxOf(element) !== null,
    ) ?? document.body;
  return {
    container: describe(main, true, header),
    header: header ? describe(header, false, header) : null,
    documentHeight: document.documentElement.scrollHeight,
  };
}

// The outline of the page as it is now: scroll it to the top first.
export async function readOutline(page) {
  const data = await page.evaluate(collectOutlineData);
  return selectTopBlocks(data);
}
