/**
 * The markdown mirrors of the motion pages: for each one, the HTML page it converts and the route it is written to. Every
 * address of a motion page has its mirror, which reads as the page does in the framework of the address:
 *
 * - a reading (`/react/motion/loop/guide`) has `/react/motion/loop/guide.md`;
 * - a feature's framework address without its tab (`/react/motion/loop`), which the site redirects to the default tab, has
 *   the default tab's reading as `/react/motion/loop.md`;
 * - a bare address (`/motion/loop`), which the site answers with a stub that sends the reader to a reading, has the React
 *   reading as `/motion/loop.md`, and its first line names where the same page is in the other frameworks;
 * - a neutral page (`/motion/api`) has one mirror, at its own address, and so has the overview (`/motion.md`).
 *
 * A feature's reading ends with a line that names its other tabs. The URL rules are in framework-url.ts: this module only
 * lists the mirrors that they imply.
 */
import {
  EXAMPLE_FRAMEWORKS,
  type ExampleFramework,
} from '../stores/exampleFrameworkStore.ts';
import {
  DEFAULT_FRAMEWORK,
  FEATURE_TAB_LABELS,
  bareMotionPaths,
  defaultTab,
  featureTabs,
  motionPagePaths,
  prefixed,
  splitMotionPath,
  withFramework,
  type FeatureTab,
} from './framework-url.ts';
import { FRAMEWORK_LABELS } from './motion-facts.ts';
import {
  markdownPath,
  MARKDOWN_EXTENSION,
  type MarkdownLinks,
} from './motion-markdown.ts';
import { MOTION_NEEDS } from './motion-nav.ts';

/** The feature page a mirror shows: its slug and tab, and the framework it is read in (none for a bare address). */
export type MotionFeature = {
  slug: string;
  tab: FeatureTab;
  framework?: ExampleFramework;
};

/** A markdown mirror of a motion page. Routes start with a slash and name no extension. */
export type MotionMirror = {
  /** The route of the HTML page that the mirror converts: the file `<source>/index.html` of the build. */
  source: string;
  /** The route of the mirror, without its extension: the file is `markdownPath(page)`. */
  page: string;
  /** The bare address that the mirror is the React reading of, for a bare address. */
  bare?: string;
  /** The feature and tab of a feature's page: its other tabs are named at its end. */
  feature?: MotionFeature;
};

/** Every markdown mirror of a motion page: each reading and each default tab in every framework, the bare addresses, and
 * the neutral pages. */
export function motionMirrors(): MotionMirror[] {
  const mirrors: MotionMirror[] = [];

  for (const framework of EXAMPLE_FRAMEWORKS) {
    for (const page of motionPagePaths()) {
      const source = withFramework(page.path, framework);
      mirrors.push({
        source,
        page: source,
        feature: featureOf(page.path, framework),
      });
    }
    for (const need of MOTION_NEEDS) {
      if (need.tabs === undefined || need.href.includes('#')) continue;
      mirrors.push({
        source: withFramework(need.href, framework),
        page: prefixed(framework, need.href),
        feature: featureOf(need.href, framework),
      });
    }
  }

  for (const bare of bareMotionPaths()) {
    mirrors.push({
      source: withFramework(bare, DEFAULT_FRAMEWORK),
      page: bare,
      bare,
      feature: featureOf(bare),
    });
  }

  for (const need of MOTION_NEEDS) {
    if (need.perFramework || need.href.includes('#')) continue;
    mirrors.push({ source: need.href, page: need.href });
  }

  return mirrors;
}

/**
 * The feature and tab of a motion address: its own tab, or the default tab of a feature whose address has none. Undefined
 * for a page that is no feature.
 */
function featureOf(
  path: string,
  framework?: ExampleFramework,
): MotionFeature | undefined {
  const found = splitMotionPath(path);
  if (found === undefined) return undefined;
  const tab = found.tab ?? defaultTab(found.slug);
  return tab === undefined ? undefined : { slug: found.slug, tab, framework };
}

/**
 * The first line of the mirror of a bare address: the React reading of the page, and the address of the same page in each
 * other framework, with the origin of the site.
 */
export function bareNote(bare: string, origin: string): string {
  const others = EXAMPLE_FRAMEWORKS.filter(
    (framework) => framework !== DEFAULT_FRAMEWORK,
  );
  const names = others.map((framework) => FRAMEWORK_LABELS[framework]);
  const addresses = others.map(
    (framework) => `${origin}${markdownPath(prefixed(framework, bare))}`,
  );
  return `> The React reading of this page. The same page in ${listed(names)}: ${listed(addresses)}.`;
}

/**
 * The line that ends a feature's reading: its other tabs, each linked to its own mirror when it has one. Empty when the
 * feature has no other tab.
 */
export function siblingTabsNote(
  feature: MotionFeature,
  links: MarkdownLinks,
): string {
  const others = featureTabs(feature.slug).filter((tab) => tab !== feature.tab);
  if (others.length === 0) return '';
  const items = others.map((tab) => {
    const path = withFramework(
      `/motion/${feature.slug}/${tab}`,
      feature.framework,
    );
    const target = links.hasMirror(path) ? markdownPath(path) : path;
    return `[${FEATURE_TAB_LABELS[tab]}](${links.origin}${target})`;
  });
  return `The other tabs of this page: ${listed(items)}.`;
}

/** A list of words, with `and` before the last. */
function listed(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
