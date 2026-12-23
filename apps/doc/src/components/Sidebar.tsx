import React, { Fragment, useEffect, useRef, useState } from 'react';
import { Button, classNames, Divider, useMotion } from '@udixio/ui-react';
import { useLinkFramework } from '@/lib/framework-choice';
import {
  splitFramework,
  splitMotionPath,
  withFramework,
} from '@/lib/framework-url';

// ─── Nav mode ─────────────────────────────────────────────────────────────────

export type NavPage = {
  slug: string;
  label: string;
  href?: string;
};

export type NavGroup = {
  subCategory?: string;
  pages: NavPage[];
};

export type NavSection = {
  category: string;
  /** Shorthand for a single flat group with no sub-category label. */
  pages?: NavPage[];
  /** Full form: multiple groups, each with an optional sub-category label. */
  groups?: NavGroup[];
};

export type NavSidebarProps = {
  sections: NavSection[];
  basePath?: string;
  /** Pathname used to mark the current page; defaults to `window.location`. */
  pathname?: string | null;
  /** Accessible name of the navigation landmark, e.g. "Animation documentation". */
  label?: string;
};

function resolveHref(page: NavPage, basePath: string) {
  return page.href ?? `${basePath}/${page.slug}`;
}

/** `/motion/lists/` and `/motion/lists` are the same page; the root `/` keeps its slash. */
function withoutTrailingSlash(path: string) {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

/**
 * The page whose link matches `pathname`, a framework prefix aside: an exact match, a feature on any of its tabs
 * (`/motion/presence/examples` is the page of Presence), or — for `/overview` links — any sibling route of that section
 * (`/components/button/api` belongs to `/components/button/overview`).
 */
export function findActivePage(
  sections: NavSection[],
  basePath: string,
  pathname: string | null,
): NavPage | null {
  if (!pathname) return null;
  const current = withoutTrailingSlash(splitFramework(pathname).path);
  const motion = splitMotionPath(current);
  for (const { pages, groups } of sections) {
    const all = groups ? groups.flatMap((g) => g.pages) : (pages ?? []);
    for (const page of all) {
      const href = withoutTrailingSlash(resolveHref(page, basePath));
      if (current === href) return page;
      if (
        href.endsWith('/overview') &&
        current.startsWith(href.slice(0, -'overview'.length))
      ) {
        return page;
      }
      // Each tab of a feature marks the feature; a link to a section of a page (`#`) does not.
      if (
        motion !== undefined &&
        !href.includes('#') &&
        splitMotionPath(href)?.slug === motion.slug
      ) {
        return page;
      }
    }
  }
  return null;
}

/**
 * The grouped page links of one documentation section; the panel that hosts
 * them (and its title) belongs to the caller. Its links name the framework of the reading (framework-urls spec §2.8).
 */
export const NavSidebar = ({
  sections,
  basePath = '',
  pathname: pathnameProp,
  label,
}: NavSidebarProps) => {
  const [pathname, setPathname] = useState<string | null>(pathnameProp ?? null);

  useEffect(() => {
    if (pathnameProp !== undefined) {
      setPathname(pathnameProp);
      return;
    }
    const sync = () => setPathname(window.location.pathname);
    sync();
    document.addEventListener('astro:page-load', sync);
    return () => document.removeEventListener('astro:page-load', sync);
  }, [pathnameProp]);

  const framework = useLinkFramework(pathname);
  const activePage = findActivePage(sections, basePath, pathname);

  return (
    <nav className="flex flex-col gap-4 p-2" aria-label={label}>
      {sections.map(({ category, pages, groups }) => {
        const normalizedGroups: NavGroup[] =
          groups ?? (pages ? [{ pages }] : []);

        return (
          <Fragment key={category}>
            <div>
              <div className="flex flex-col gap-1 rounded-3xl overflow-hidden">
                {normalizedGroups.map((group, groupIndex) => (
                  <div
                    key={group.subCategory ?? groupIndex}
                    className=" overflow-hidden pt-1"
                  >
                    {groupIndex === 0 && (
                      <div className="px-3 pt-2 pb-1 text-label-small text-outline">
                        {category}
                      </div>
                    )}
                    {group.subCategory && (
                      <div className="px-3 pt-2 pb-1 text-label-small text-outline-variant">
                        {group.subCategory}
                      </div>
                    )}
                    <div className={classNames('flex flex-col gap-1 ')}>
                      {group.pages.map((page) => {
                        const isActive = page === activePage;
                        return (
                          // The current page is marked to the eye as it is to assistive technology: a tonal pill, as
                          // Material marks the active destination of a navigation drawer.
                          <Button
                            key={page.slug}
                            size="small"
                            href={withFramework(
                              resolveHref(page, basePath),
                              framework,
                            )}
                            className={classNames('justify-start w-full', {
                              'text-secondary bg-transparent shadow-none!':
                                !isActive,
                            })}
                            label={page.label}
                            aria-current={isActive ? 'page' : undefined}
                            variant={isActive ? 'tonal' : 'text'}
                            edgeAligned={false}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <Divider />
          </Fragment>
        );
      })}
    </nav>
  );
};

// ─── TOC mode ─────────────────────────────────────────────────────────────────

type HeadingItem = {
  id: string;
  text: string;
  level: number;
};

function slugify(text: string) {
  return (text || '')
    .toString()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type TocSidebarProps = {
  mode: 'toc';
};

/**
 * The highlight of the active table-of-contents link. It is a shared element: when the active link changes, the highlight
 * of the previous link morphs into the one of the new link, even while the page scrolls.
 */
const TocHighlight = () => {
  const highlight = useMotion<HTMLDivElement>({
    layout: true,
    shared: 'doc-sidebar-button',
  });
  return (
    <div
      ref={highlight.ref}
      className="absolute pointer-events-none h-full w-full border border-outline-variant top-0 left-0 rounded-xl"
    />
  );
};

const TocSidebar = () => {
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const headingsRef = useRef<HeadingItem[]>([]);

  useEffect(() => {
    // A heading inside a live example or a scene belongs to the demo, not to the page's sections. The table of contents
    // leaves it alone: listing it would be wrong, and giving it an id would change markup that its island has not
    // hydrated yet.
    const nodes = Array.from(
      document.querySelectorAll<HTMLHeadingElement>('main h1, main h2'),
    ).filter((el) => !el.closest('[data-view="preview"], [data-motion-scene]'));

    if (nodes.length === 0) {
      setHeadings([]);
      return;
    }

    const items: HeadingItem[] = nodes.map((el) => {
      if (!el.id) {
        const id = slugify(el.textContent || 'section');
        let unique = id;
        let i = 2;
        while (document.getElementById(unique)) unique = `${id}-${i++}`;
        el.id = unique;
      }
      return {
        id: el.id,
        text: el.textContent || '',
        level: Number(el.tagName.replace('H', '')) || 2,
      };
    });

    headingsRef.current = items;
    setHeadings(items);
  }, []);

  // Scroll-based detection with adaptive threshold.
  // As the page approaches its bottom, the threshold grows from OFFSET toward
  // 90% of viewport height — this ensures headings that can never reach the
  // top threshold still activate in order, without any sudden "last heading wins" jump.
  useEffect(() => {
    if (headings.length === 0) return;

    const OFFSET = 120;

    const onScroll = () => {
      const items = headingsRef.current;
      const scrollY = window.scrollY;
      const innerHeight = window.innerHeight;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - innerHeight,
      );

      const remaining = Math.max(0, maxScroll - scrollY);
      const t = maxScroll > 0 ? 1 - Math.min(1, remaining / innerHeight) : 0;
      const threshold = OFFSET + (innerHeight * 0.9 - OFFSET) * t;

      let current: string | null = null;
      for (const h of items) {
        const el = document.getElementById(h.id);
        if (!el) continue;
        const absTop = el.getBoundingClientRect().top + scrollY;
        if (absTop <= scrollY + threshold) {
          current = h.id;
        }
      }
      if (current) setActiveId(current);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    return () => window.removeEventListener('scroll', onScroll);
  }, [headings]);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({ top: y, behavior: 'smooth' });
      setActiveId(id);
      history.replaceState(null, '', `#${id}`);
    }
  };

  const title = headings.find((h) => h.level === 1)?.text;
  const sections = headings.filter((h) => h.level === 2);

  // The shell (and its width) renders unconditionally, even before headings
  // are known -- `headings` only populates once a post-mount effect scans
  // the page, and gating the whole `<aside>` on that left no space reserved
  // for it in the initial paint. That reserved 200px popping in ~1s later
  // shifted the entire centered content column left by 100px out from under
  // anything already mounted below it (e.g. a Switch mid-FLIP-baseline).
  return (
    <aside className="sticky top-0 h-screen p-4 pt-16 w-[200px]">
      {headings.length > 0 && (
        <>
          <div className="text-title-small text-on-surface-variant">
            On this page
          </div>
          {title && <p className="mt-2 text-title-large">{title}</p>}
          <nav
            aria-label="On this page"
            className="flex flex-col mt-2 gap-1 w-fit"
          >
            {sections.map((h) => (
              <div key={h.id} className="relative -mx-4">
                <Button
                  size="small"
                  variant="text"
                  className={classNames(
                    'text-on-surface-variant w-full justify-start',
                    {
                      'text-primary': h.id === activeId,
                    },
                  )}
                  aria-current={h.id === activeId ? 'location' : undefined}
                  href={`#${h.id}`}
                  onClick={(e) => handleClick(e, h.id)}
                >
                  {h.text}
                </Button>
                {h.id === activeId && <TocHighlight />}
              </div>
            ))}
          </nav>
        </>
      )}
    </aside>
  );
};

// ─── Unified export ───────────────────────────────────────────────────────────

export type SidebarProps = TocSidebarProps;

export const Sidebar = (_props: SidebarProps) => <TocSidebar />;

// ─── Theme nav data ───────────────────────────────────────────────────────────

export const THEME_SECTIONS: NavSection[] = [
  {
    category: 'Tools',
    pages: [{ slug: 'builder', label: 'Builder', href: '/theme/builder' }],
  },
  {
    category: 'Your theme',
    pages: [
      { slug: 'introduction', label: 'Introduction' },
      { slug: 'configuration', label: 'Configuration' },
      { slug: 'colors', label: 'Colors & Surfaces' },
      { slug: 'dark-mode', label: 'Dark mode' },
      { slug: 'sub-themes', label: 'Sub-themes' },
      { slug: 'typography', label: 'Typography' },
      { slug: 'variants', label: 'Variants' },
      { slug: 'palettes', label: 'Custom palettes' },
    ],
  },
  {
    category: 'Theme engine',
    groups: [
      {
        pages: [
          { slug: 'advanced', label: 'Overview' },
          { slug: 'advanced/loader', label: 'Using loader()' },
          { slug: 'advanced/variants', label: 'Variants API' },
          { slug: 'advanced/palettes', label: 'Palettes API' },
          { slug: 'advanced/colors', label: 'Colors API' },
        ],
      },
      {
        subCategory: 'Plugins',
        pages: [
          { slug: 'advanced/plugins', label: 'Plugin system' },
          { slug: 'advanced/plugins/tailwind', label: 'TailwindPlugin' },
          { slug: 'advanced/plugins/font', label: 'FontPlugin' },
        ],
      },
    ],
  },
];

// ─── Get started nav data ─────────────────────────────────────────────────────

export const GETSTARTED_SECTIONS: NavSection[] = [
  {
    category: 'Getting started',
    pages: [
      { slug: 'introduction', label: 'Introduction' },
      { slug: 'react', label: 'React' },
      { slug: 'angular', label: 'Angular' },
      { slug: 'svelte', label: 'Svelte' },
      { slug: 'troubleshooting', label: 'Troubleshooting' },
    ],
  },
  {
    category: 'Guides',
    pages: [
      { slug: 'icons', label: 'Icons' },
      { slug: 'languages', label: 'Languages and right to left' },
    ],
  },
  {
    category: 'Versions',
    pages: [
      { slug: 'migration', label: 'Migration' },
      { slug: 'versioning', label: 'Versioning and support' },
    ],
  },
  {
    category: 'AI agents',
    pages: [{ slug: 'agents', label: 'Overview', href: '/agents' }],
  },
];
