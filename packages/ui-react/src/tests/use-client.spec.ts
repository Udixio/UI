import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('../lib/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** What only a client module may do: call a hook, or create a context. */
const CLIENT_CODE = /\buse[A-Z]\w*(<[^()]*>)?\(|\bcreate(Context|UseStyle)\b/;
const DIRECTIVE = /^'use client';/;
const EXPORTS_ALL = /^export \* from/m;

/** The code of a module without its comments and without the re-exports of an index, which run nothing. */
const codeOf = (source: string) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/^export .* from .*$/gm, '');

const modules = Object.entries(sources);

describe("The 'use client' directive", () => {
  it.each(modules.filter(([, source]) => CLIENT_CODE.test(codeOf(source))))(
    '%s runs in the browser, and declares it',
    (_path, source) => {
      expect(source).toMatch(DIRECTIVE);
    },
  );

  // A client boundary cannot re-export everything of a module, and would turn `generateThemeCss` and the style functions of
  // the core into references that a Server Component cannot call.
  it.each(modules.filter(([, source]) => EXPORTS_ALL.test(source)))(
    '%s re-exports, and is no client boundary',
    (_path, source) => {
      expect(source).not.toMatch(DIRECTIVE);
    },
  );
});
