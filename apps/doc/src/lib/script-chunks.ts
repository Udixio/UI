/** The bytes under which scripts used by almost the same pages share one file. */
const SMALL = 20_000;

/**
 * How the scripts of the site are cut into files. Left to itself, the bundler gives a file to each module that two pages share, most
 * of them under 2 KB, and a page asks for more than a hundred of them.
 *
 * What every page loads for its layout (the navigation, React) goes in two files. The theme engine has a file of its own, and
 * what applies a theme to the site another: few pages use them. The other modules of the motion and React packages, and the two parts
 * that every code sample has, are grouped by the pages that use them: a page is not given what it does not show. The theme worker, a
 * second copy of the engine, keeps the file of its own that `@udixio/tailwind` gives it: only a change of theme downloads it.
 */
export const scriptChunks = {
  groups: [
    {
      name: 'react',
      priority: 4,
      test: /node_modules\/(react|react-dom|scheduler)\//,
    },
    {
      name: 'site',
      priority: 3,
      test: /packages\/core\/|node_modules\/(tailwind-merge|clsx|nanostores|@nanostores\/react|@astrojs\/react|astro)\/|apps\/doc\/src\/(stores\/(?!theme(Config|Draft)Store)|lib\/dissolve\.|components\/(Navigation|Sidebar)\.)/,
    },
    {
      name: 'theme',
      priority: 2,
      test: /packages\/theme\//,
    },
    {
      name: 'theme-provider',
      priority: 2,
      test: /packages\/tailwind\/(?!dist\/dynamic-theme-worker)|packages\/ui-react\/src\/lib\/effects\/ThemeProvider\.|apps\/doc\/src\/stores\/theme(Config|Draft)Store\./,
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
