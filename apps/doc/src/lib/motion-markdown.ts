/**
 * The markdown mirror of a motion page: the article of its built HTML, read as a reader reads it, as markdown.
 *
 * The HTML is the source, so a mirror cannot drift from the page it stands for. What a reader does not read is left out:
 * the site chrome (the framework switch, the tabs, the related needs), the live demos (their previews, scenes and controls),
 * the scripts and the buttons, every element the page hides with `hidden`, such as the variants of the other frameworks,
 * and a list whose items are all links to sections of the page (a table of contents). A code panel is the exception: it
 * keeps its code even when the page hides it, so that a page with no framework of its own gives the code of each framework,
 * fenced with the language of its `pre` and named with the framework of its panel. Internal links become absolute, and
 * point to the markdown mirror of their page when there is one.
 *
 * The root of a page is the element marked `data-markdown-root` (the article of a motion page), else the first article,
 * else the main element.
 */
import rehypeParse from 'rehype-parse';
import rehypeRemark from 'rehype-remark';
import remarkGfm from 'remark-gfm';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';
import type { Element, ElementContent, Root, Text } from 'hast';
import {
  EXAMPLE_FRAMEWORKS,
  type ExampleFramework,
} from '../stores/exampleFrameworkStore.ts';
import { FRAMEWORK_LABELS } from './motion-facts.ts';

/** The extension of a markdown file: the file of a route is the route with it. */
export const MARKDOWN_EXTENSION = '.md';

/** The file a route's markdown is written to. */
export function markdownPath(route: string): string {
  return `${route}${MARKDOWN_EXTENSION}`;
}

/** What the conversion needs to know about the site to write its links. */
export type MarkdownLinks = {
  /** The origin of the site, without a trailing slash: `https://ui.udixio.fr`. */
  origin: string;
  /** Whether a page path, without its extension, has a markdown mirror: a link to such a page is written to the mirror. */
  hasMirror: (path: string) => boolean;
};

/** Elements whose content is never read: scripts, styles, controls, and the forms of the live demos. */
const NOT_READ = new Set([
  'audio',
  'button',
  'canvas',
  'dialog',
  'fieldset',
  'form',
  'iframe',
  'input',
  'label',
  'legend',
  'nav',
  'noscript',
  'object',
  'output',
  'script',
  'select',
  'style',
  'svg',
  'template',
  'textarea',
  'video',
]);

/** Elements that flow within a line of text. Two of them that the page sets side by side are separated by a space. */
const INLINE = new Set([
  'a',
  'abbr',
  'b',
  'bdi',
  'cite',
  'code',
  'data',
  'del',
  'em',
  'i',
  'kbd',
  'mark',
  'q',
  's',
  'samp',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'time',
  'u',
  'var',
]);

/** The headings of a page, the titles of its sections and of its cards. */
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

/** A character that makes a word: two of them side by side, with no space between, are two words in the page. */
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/** A URL scheme (`https:`, `mailto:`): an address that is not relative to the site. */
const SCHEME = /^[a-z][a-z\d+.-]*:/i;

/** The markdown is GitHub flavoured (tables), and its lists are marked with dashes. */
const STRINGIFY = { bullet: '-', listItemIndent: 'one' } as const;

/** The parser of a page's HTML, and the two steps of its conversion: built once, for every page. */
const parser = unified().use(rehypeParse);
const toMdast = unified().use(rehypeRemark);
const toMarkdown = unified().use(remarkGfm).use(remarkStringify, STRINGIFY);

/**
 * The markdown of the article of an HTML page, or of its main element when it has no article. Throws when it has neither.
 */
export async function motionPageMarkdown(
  html: string,
  links: MarkdownLinks,
): Promise<string> {
  const document = parser.parse(html);
  const root =
    findElement(
      document,
      (element) => element.properties?.dataMarkdownRoot !== undefined,
    ) ??
    findElement(document, (element) => element.tagName === 'article') ??
    findElement(document, (element) => element.tagName === 'main');
  if (root === undefined) {
    throw new Error('the page has no article or main element to convert');
  }
  const tree: Root = {
    type: 'root',
    children: convertNodes(root.children, links),
  };
  const mdast = await toMdast.run(tree);
  return toMarkdown.stringify(mdast).replace(/\xa0/g, ' ');
}

/** The first element of a tree that the predicate accepts, in document order: the search does not go into a match. */
function findElement(
  node: Root | Element,
  accept: (element: Element) => boolean,
): Element | undefined {
  for (const child of node.children) {
    if (child.type !== 'element') continue;
    if (accept(child)) return child;
    const found = findElement(child, accept);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The class names of an element. */
function classesOf(element: Element): string[] {
  const value = element.properties?.className;
  return Array.isArray(value) ? value.map(String) : [];
}

/** Whether the page leaves the element out of what a reader reads. */
function isOmitted(element: Element): boolean {
  const properties = element.properties ?? {};
  return (
    NOT_READ.has(element.tagName) ||
    properties.hidden === true ||
    // Decoration that assistive technology skips too: the text that a screen reader reads is in its `sr-only` twin.
    properties.ariaHidden === 'true' ||
    // The chrome and the demos say what they are: `data-markdown-ignore` marks a navigation, and the scene, the preview
    // and the tabs of a live example have their own attributes.
    properties.dataMarkdownIgnore !== undefined ||
    properties.dataMotionScene !== undefined ||
    properties.dataView === 'preview' ||
    properties.role === 'tablist'
  );
}

/** The plain text of a node. */
function textOf(node: ElementContent): string {
  if (node.type === 'text') return node.value;
  if (node.type !== 'element') return '';
  return node.children.map(textOf).join('');
}

function isInlineElement(node: ElementContent): node is Element {
  return node.type === 'element' && INLINE.has(node.tagName);
}

function isInline(node: ElementContent): boolean {
  return node.type === 'text' || isInlineElement(node);
}

/**
 * Whether a space belongs between two siblings that the page sets side by side: two inline elements (two spans, two code
 * chips), each with a word at the edge that touches the other. A text node beside an element is one word that markup
 * splits (`<em>un</em>believable`), so it gets no space.
 */
function needsSpace(previous: ElementContent, next: ElementContent): boolean {
  if (!isInlineElement(previous) || !isInlineElement(next)) return false;
  return (
    WORD_CHARACTER.test(textOf(previous).slice(-1)) &&
    WORD_CHARACTER.test(textOf(next).slice(0, 1))
  );
}

/** A span that the page displays as a block: it starts a line of its own. */
function isBlockSpan(node: ElementContent): boolean {
  return (
    node.type === 'element' &&
    node.tagName === 'span' &&
    classesOf(node).includes('block')
  );
}

/** The last node that is not white space between blocks. */
function lastSignificant(nodes: ElementContent[]): ElementContent | undefined {
  for (let index = nodes.length - 1; index >= 0; index--) {
    const node = nodes[index];
    if (!(node.type === 'text' && node.value.trim() === '')) return node;
  }
  return undefined;
}

/** Converts a list of sibling nodes, with the spaces and the line breaks that separate them. */
function convertNodes(
  nodes: ElementContent[],
  links: MarkdownLinks,
): ElementContent[] {
  const result: ElementContent[] = [];
  for (const node of nodes) {
    if (node.type === 'comment') continue;
    const converted =
      node.type === 'element' ? convertElement(node, links) : [node];
    for (const item of converted) {
      const previous = result.at(-1);
      const significant = lastSignificant(result);
      if (
        significant !== undefined &&
        isBlockSpan(item) &&
        isInline(significant)
      ) {
        result.push(createElement('br', []));
      } else if (previous !== undefined && needsSpace(previous, item)) {
        result.push(text(' '));
      }
      result.push(item);
    }
  }
  return result;
}

/** The nodes an element becomes in the markdown: none, the element itself, or the nodes it holds. */
function convertElement(
  element: Element,
  links: MarkdownLinks,
): ElementContent[] {
  if (element.properties?.dataView === 'code') return codeBlock(element);
  if (isOmitted(element)) return [];
  if (element.tagName === 'pre') {
    labelCode(element);
    return [element];
  }
  if (
    (element.tagName === 'ul' || element.tagName === 'ol') &&
    isLinkList(element)
  ) {
    return [];
  }

  element.children = convertNodes(element.children, links);
  // The label of a part of an entry (Parameters, Example) is set in bold.
  if (element.properties?.dataTitle !== undefined) {
    element.children = [createElement('strong', element.children)];
  }
  switch (element.tagName) {
    case 'a':
      return linkOrAnchor(element, links);
    case 'td':
    case 'th':
      // A line break within a cell cannot stay one: the separator keeps the values apart.
      element.children = element.children.map((child) =>
        child.type === 'element' && child.tagName === 'br' ? text('; ') : child,
      );
      return [element];
    case 'table':
      return tableWithCaption(element);
    case 'ul':
    case 'ol':
      return listOfCards(element);
    case 'dl':
      return definitionList(element);
    case 'details':
      return element.children;
    case 'summary':
      element.tagName = 'div';
      return [element];
    default:
      return [element];
  }
}

/** A list of links to the sections of the page, and nothing else: a table of contents, which the markdown does not need. */
function isLinkList(list: Element): boolean {
  const items = list.children.filter(
    (child): child is Element =>
      child.type === 'element' && child.tagName === 'li',
  );
  return items.length > 0 && items.every(isSectionLinkItem);
}

function isSectionLinkItem(item: Element): boolean {
  const parts = item.children.filter(
    (child) => !(child.type === 'text' && child.value.trim() === ''),
  );
  const [only] = parts;
  return (
    parts.length === 1 &&
    only.type === 'element' &&
    only.tagName === 'a' &&
    String(only.properties?.href ?? '').startsWith('#')
  );
}

/** An anchor within the page has no place in the markdown, so its text stays. Any other link is written absolutely. */
function linkOrAnchor(anchor: Element, links: MarkdownLinks): ElementContent[] {
  const href = anchor.properties?.href;
  if (typeof href !== 'string') return [anchor];
  if (href.startsWith('#')) return anchor.children;
  anchor.properties.href = absoluteHref(href, links);
  return [anchor];
}

/**
 * The address of a link. An external one (a scheme, or a protocol-relative `//`) stays as it is. A link to a page of the
 * site is written from the origin, to the page's markdown when it has one; its query and hash are kept. A relative link is
 * refused: a mirror is read on its own, where a relative address means another page, so the link must start at the root.
 */
function absoluteHref(href: string, links: MarkdownLinks): string {
  if (href.startsWith('//') || SCHEME.test(href)) return href;
  if (!href.startsWith('/')) {
    throw new Error(
      `the link ${JSON.stringify(href)} is relative: a link of a motion page starts at the root (/…)`,
    );
  }
  const [, path = '', suffix = ''] = /^([^?#]*)(.*)$/.exec(href) ?? [];
  const page = path.length > 1 ? path.replace(/\/+$/, '') : path;
  const target = links.hasMirror(page) ? markdownPath(page) : page;
  return `${links.origin}${target}${suffix}`;
}

/**
 * The code of a code panel: its `pre`, labelled with the language that the page gives it, and with the name of its
 * framework when the panel has one (a page that shows the code of each framework).
 */
function codeBlock(panel: Element): ElementContent[] {
  const pre = findElement(panel, (element) => element.tagName === 'pre');
  if (pre === undefined) return [];
  labelCode(pre);
  const framework = panel.properties?.dataFramework;
  if (!isExampleFramework(framework)) return [pre];
  return [
    createElement('p', [
      createElement('strong', [text(FRAMEWORK_LABELS[framework])]),
    ]),
    pre,
  ];
}

function isExampleFramework(value: unknown): value is ExampleFramework {
  return (EXAMPLE_FRAMEWORKS as readonly unknown[]).includes(value);
}

/**
 * Gives the code of a `pre` the `language-*` class that the markdown reads as the language of its fence. The page sets the
 * language on the `pre` (`data-language`), as the highlighter of Astro does.
 */
function labelCode(pre: Element): void {
  const language = pre.properties?.dataLanguage;
  if (typeof language !== 'string' || language === '') return;
  let code = pre.children.find(
    (child): child is Element =>
      child.type === 'element' && child.tagName === 'code',
  );
  if (code === undefined) {
    code = createElement('code', pre.children);
    pre.children = [code];
  }
  code.properties = { ...code.properties, className: [`language-${language}`] };
}

/**
 * A list of cards, each with a heading, is a sequence of sections: each card becomes a block of its own, under its heading,
 * rather than a list item that holds a heading. A list without headings stays a list.
 */
function listOfCards(list: Element): ElementContent[] {
  const items = list.children.filter(
    (child): child is Element =>
      child.type === 'element' && child.tagName === 'li',
  );
  const holdsHeading = (item: Element) =>
    item.children.some(
      (child) => child.type === 'element' && HEADINGS.has(child.tagName),
    );
  if (!items.some(holdsHeading)) return [list];
  return items.map((item) => createElement('div', item.children));
}

/** A table's caption, which the markdown has no place for, becomes a paragraph above the table. */
function tableWithCaption(table: Element): ElementContent[] {
  const caption = table.children.find(
    (child): child is Element =>
      child.type === 'element' && child.tagName === 'caption',
  );
  if (caption === undefined) return [table];
  table.children = table.children.filter((child) => child !== caption);
  return [createElement('p', caption.children), table];
}

/** A term and the definition that the page gives it, as the children of a definition list. */
type TermGroup = { terms: ElementContent[]; definitions: ElementContent[] };

/**
 * A definition list. A term with an inline definition is a list item, the term in bold, then a colon, then the definition.
 * A definition that holds blocks (paragraphs, lists) cannot sit in a list item of the markdown: its term becomes a bold
 * paragraph of its own, and the blocks follow it.
 */
function definitionList(list: Element): ElementContent[] {
  const result: ElementContent[] = [];
  let items: Element[] = [];
  const flush = () => {
    if (items.length > 0) result.push(createElement('ul', items));
    items = [];
  };
  for (const group of termGroups(list)) {
    if (group.terms.length === 0) continue;
    if (holdsBlocks(group.definitions)) {
      flush();
      result.push(
        createElement('p', [createElement('strong', group.terms)]),
        ...group.definitions,
      );
    } else {
      items.push(
        createElement('li', [
          createElement('strong', group.terms),
          text(': '),
          ...group.definitions,
        ]),
      );
    }
  }
  flush();
  return result;
}

/** The terms of a definition list, each with the definitions that follow it: a `div` that groups a term is unwrapped. */
function termGroups(list: Element): TermGroup[] {
  const groups: TermGroup[] = [];
  let group: TermGroup = { terms: [], definitions: [] };
  for (const child of unwrapGroups(list.children)) {
    if (child.type !== 'element') continue;
    if (child.tagName === 'dt') {
      if (group.definitions.length > 0) {
        groups.push(group);
        group = { terms: [], definitions: [] };
      }
      group.terms.push(...child.children);
    } else if (child.tagName === 'dd') {
      group.definitions.push(...child.children);
    }
  }
  groups.push(group);
  return groups;
}

/** Whether nodes include a block: an element that the page does not set within a line of text. */
function holdsBlocks(nodes: ElementContent[]): boolean {
  return nodes.some(
    (node) =>
      node.type === 'element' &&
      !INLINE.has(node.tagName) &&
      node.tagName !== 'br',
  );
}

/** The children of a definition list, with the `div` that groups a term with its definition unwrapped. */
function unwrapGroups(nodes: ElementContent[]): ElementContent[] {
  return nodes.flatMap((node) =>
    node.type === 'element' && node.tagName === 'div' ? node.children : [node],
  );
}

function createElement(tagName: string, children: ElementContent[]): Element {
  return { type: 'element', tagName, properties: {}, children };
}

function text(value: string): Text {
  return { type: 'text', value };
}
