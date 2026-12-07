// The files of a build that an entry loads at once, read from the static imports of its chunks. The weight lines of
// `.size-limit.mjs` and their tests use it: a lazy entry is not followed, and the chunks are read under the names the build writes.
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

/**
 * The relative specifiers a built module loads at once: its static imports and its re-exports, and in a CommonJS build the `require`s
 * that a statement assigns or sequences (`= require("./a.cjs")`, `, require(...)`), at any depth. A `require` that an arrow
 * function returns is a dynamic load, as an `import()` is, and is not read.
 * @param {string} code - The source of the module.
 * @returns {string[]} The specifiers, as written.
 */
export function staticSpecifiers(code) {
  const imports = [...code.matchAll(/^import\b[^;]*?["'](\.[^"']+)["']/gm)];
  const reexports = [
    ...code.matchAll(/^export\b[^;]*?\bfrom\s*["'](\.[^"']+)["']/gm),
  ];
  const requires = [
    ...code.matchAll(/(?:^|[=,;])\s*require\(["'](\.[^"']+)["']\)/gm),
  ];
  return [...imports, ...reexports, ...requires].map((match) => match[1]);
}

/**
 * The files of a build that an entry loads at once: the entry, then each chunk its static imports reach, and the chunks those
 * reach, in the order they are met. A dynamic `import()` is not followed: a lazy entry is not loaded with the one that names it.
 * A specifier is resolved against the folder of the file that writes it, as a browser does: `providers/waapi.js` importing
 * `../svg-fields.js` reaches `svg-fields.js` at the root of the build.
 * @param {string} dir - The folder of the build.
 * @param {string} entry - The file of the entry, as the build names it (`index.js`).
 * @returns {string[]} The file names, relative to `dir` with `/` separators, the entry first.
 */
export function staticClosure(dir, entry) {
  const files = [];
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.shift();
    if (files.includes(file)) continue;
    files.push(file);
    for (const specifier of staticSpecifiers(
      readFileSync(join(dir, file), 'utf8'),
    ))
      queue.push(posix.join(posix.dirname(file), specifier));
  }
  return files;
}
