/**
 * The markdown mirrors of the motion pages: for each one, the HTML page it converts and the file it is written to, both as
 * routes. Every address of a motion page has its mirror, which reads as the page does in the framework of the address:
 *
 * - a reading (`/react/motion/loop/guide`) has `/react/motion/loop/guide.md`;
 * - a feature's framework address without its tab (`/react/motion/loop`), which the site redirects to the default tab, has
 *   the default tab's reading as `/react/motion/loop.md`;
 * - a bare address (`/motion/loop`), which the site answers with a stub that sends the reader to a reading, has the React
 *   reading as `/motion/loop.md`, and its first line names where the same page is in the other frameworks;
 * - a neutral page (`/motion/api`) has one mirror, and so has the overview (`/motion.md`).
 *
 * The URL rules are in framework-url.ts: this module only lists the mirrors that they imply.
 */
import { EXAMPLE_FRAMEWORKS } from '../stores/exampleFrameworkStore.ts';
import {
  DEFAULT_FRAMEWORK,
  bareMotionPaths,
  motionPagePaths,
  withFramework,
} from './framework-url.ts';
import { FRAMEWORK_LABELS } from './motion-facts.ts';
import { MOTION_NEEDS } from './motion-nav.ts';

/** A markdown mirror of a motion page. Routes start with a slash and name no extension. */
export type MotionMirror = {
  /** The route of the HTML page that the mirror converts: the file `<source>/index.html` of the build. */
  source: string;
  /** The route of the mirror, written to the file `<target>`, which ends with `.md`. */
  target: string;
  /** The bare address that the mirror is the React reading of, for a bare address. */
  bare?: string;
};

/** Every markdown mirror of a motion page: each reading and each default tab in every framework, the bare addresses, and
 * the neutral pages. */
export function motionMirrors(): MotionMirror[] {
  const mirrors: MotionMirror[] = [];

  for (const framework of EXAMPLE_FRAMEWORKS) {
    for (const page of motionPagePaths()) {
      const route = withFramework(page.path, framework);
      mirrors.push({ source: route, target: `${route}.md` });
    }
    for (const need of MOTION_NEEDS) {
      if (need.tabs === undefined || need.href.includes('#')) continue;
      mirrors.push({
        source: withFramework(need.href, framework),
        target: `/${framework}${need.href}.md`,
      });
    }
  }

  for (const bare of bareMotionPaths()) {
    mirrors.push({
      source: withFramework(bare, DEFAULT_FRAMEWORK),
      target: `${bare}.md`,
      bare,
    });
  }

  for (const need of MOTION_NEEDS) {
    if (need.perFramework || need.href.includes('#')) continue;
    mirrors.push({ source: need.href, target: `${need.href}.md` });
  }

  return mirrors;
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
    (framework) => `${origin}/${framework}${bare}.md`,
  );
  return `> The React reading of this page. The same page in ${listed(names)}: ${listed(addresses)}.`;
}

/** A list of words, with `and` before the last. */
function listed(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
