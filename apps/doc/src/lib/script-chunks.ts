/** The bytes under which scripts used by almost the same pages share one file. */
const SMALL = 20_000;

/**
 * How the scripts of the site are cut into files. Left to itself, the bundler gives a file to each module that two pages share, most
 * of them under 2 KB, and a page asks for more than a hundred of them.
 *
 * What every page loads for its layout (the navigation, the theme, React) goes in two files. The other modules of the motion and React
 * packages, and the two parts that every code sample has, are grouped by the pages that use them: a page is not given components that
 * it does not show. The theme worker, a second copy of the theme engine, keeps the file of its own that `@udixio/tailwind` gives it: only a
 * change of theme downloads it.
 */
export const scriptChunks = {
  groups: [
    {
      name: 'react',
      priority: 3,
      test: /node_modules\/(react|react-dom|scheduler)\//,
    },
    {
      name: 'site',
      priority: 2,
      test: /packages\/(core|theme|tailwind)\/(?!dist\/dynamic-theme-worker)|node_modules\/(tailwind-merge|clsx|nanostores|@nanostores\/react|@astrojs\/react|astro)\/|apps\/doc\/src\/(stores\/|components\/(Navigation|Sidebar)\.)/,
    },
    {
      name: 'motion',
      priority: 1,
      test: /packages\/motion\//,
      entriesAware: true,
      entriesAwareMergeThreshold: SMALL,
    },
    {
      name: 'ui',
      test: /packages\/(ui-react|icons)\/|apps\/doc\/src\/components\/(CopyCodeButton|FrameworkTabs)\./,
      entriesAware: true,
      entriesAwareMergeThreshold: SMALL,
    },
  ],
};
