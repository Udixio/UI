/** The classes of a class string: the runs of characters that are neither blanks nor quotes. */
export const CLASS_TOKEN = /[^\s"'`]+/g;

/** Splits a class at its variant separators, outside brackets: `md:hover:bg-x` -> [md, hover, bg-x]. */
export function splitVariants(token: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < token.length; index += 1) {
    const character = token[index];
    if (character === '[' || character === '(') depth += 1;
    else if (character === ']' || character === ')')
      depth = Math.max(0, depth - 1);
    else if (character === ':' && depth === 0) {
      parts.push(token.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(token.slice(start));
  return parts;
}

/** The last segment of a class, after its variants: the utility, with the important marker and the sign it has. */
export function lastSegment(token: string): string {
  const parts = splitVariants(token);
  return parts[parts.length - 1];
}

/** The utility of a class: its last segment, without the important marker or the negative sign. */
export function utilityOf(token: string): string {
  return lastSegment(token)
    .replace(/^!+/, '')
    .replace(/!+$/, '')
    .replace(/^-/, '');
}
