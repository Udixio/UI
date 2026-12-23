import { existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

/** The path of `from './x'`, `import './x'`, `import('./x')` and `declare module './x'`, when it is relative. */
const RELATIVE_PATH =
  /(\bfrom\s*|\bimport\s*\(?\s*|\bdeclare\s+module\s+)(['"])(\.{1,2}(?:\/[^'"]*)?)\2/g;

/**
 * An option of `vite-plugin-dts` that writes the relative imports of the published types with their file: `./color` becomes
 * `./color/index.js` or `./color.js`. The sources leave it out, which a bundler accepts. Node.js does not, nor TypeScript when an
 * app resolves its imports as Node.js does (`moduleResolution: "nodenext"`): the types of the package would then be missing.
 *
 * @param {string} project The folder of the project, absolute: its sources are in `src` and its types in `dist`.
 * @returns {(filePath: string, content: string) => { content: string }}
 */
export function writeImportExtensions(project) {
  return (filePath, content) => {
    const folder = join(
      project,
      'src',
      relative(join(project, 'dist'), dirname(filePath)),
    );
    return {
      content: content.replace(RELATIVE_PATH, (whole, keyword, quote, path) => {
        const target = join(folder, path);
        const isModule = (file) =>
          ['.ts', '.tsx', '.d.ts'].some((extension) =>
            existsSync(file + extension),
          );
        if (isModule(target)) return `${keyword}${quote}${path}.js${quote}`;
        if (isModule(join(target, 'index')))
          return `${keyword}${quote}${path.replace(/\/$/, '')}/index.js${quote}`;
        return whole;
      }),
    };
  };
}
