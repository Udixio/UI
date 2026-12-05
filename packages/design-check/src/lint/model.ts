/** A place in a source file: the offset in its text, then the line and the column, both counted from 1. */
export interface SourcePosition {
  readonly offset: number;
  readonly line: number;
  readonly column: number;
}

/** One class of a class string, as written: `md:hover:bg-surface`. */
export interface ClassToken {
  readonly text: string;
  readonly position: SourcePosition;
}

/**
 * What an element's inline style tells: the property names written in it, and whether some of it cannot be read
 * statically (a spread, a computed key, a value held in a variable).
 */
export interface ElementStyle {
  readonly properties: readonly string[];
  readonly dynamic: boolean;
}

/**
 * An element of a template, whatever the framework: the model the rules read, filled by one extractor per framework.
 */
export interface LintElement {
  /** The tag as written: `div`, `button`, `Button`, `Foo.Bar`. */
  readonly name: string;
  /** Where the tag name starts. */
  readonly position: SourcePosition;
  /** The attributes by name, with their value when it is a static string; null when it is dynamic or has none. */
  readonly attributes: ReadonlyMap<string, string | null>;
  /** The classes of the element's class attributes, with the strings they hold through variables and helper calls. */
  readonly classTokens: readonly ClassToken[];
  /** The inline style, or null when the element has none. */
  readonly style: ElementStyle | null;
  /** The static text written directly inside the element, trimmed. */
  readonly text: string;
  /** Everything of the file before the element: the rules read the comment that excuses it there. */
  readonly precedingText: string;
}

/** A source file, as the rules read it. */
export interface LintFile {
  /** The path of the file, relative to the project. */
  readonly path: string;
  readonly elements: readonly LintElement[];
  /** Every class of the file, each once: the ones of the elements, and the ones of class helper calls (`cn()`, `cva()`). */
  readonly classTokens: readonly ClassToken[];
}

/** The framework a file is written for. */
export type Framework = 'react' | 'angular' | 'svelte';

/** What an extractor makes of a file: its model, or why it has none. */
export type Extraction =
  | { readonly status: 'ok'; readonly file: LintFile }
  | { readonly status: 'unsupported'; readonly framework: Framework }
  | {
      readonly status: 'error';
      readonly line: number;
      readonly message: string;
    };

/** The file extensions the lint reads, and which framework's extractor reads each. */
export interface Extractor {
  readonly extensions: ReadonlySet<string>;
  extract(path: string, text: string): Extraction;
}

/** The offsets of the starts of the lines of a text, to turn an offset into a position. */
export class LineIndex {
  private readonly lineStarts: number[] = [0];

  constructor(text: string) {
    for (let index = 0; index < text.length; index += 1) {
      if (text[index] === '\n') this.lineStarts.push(index + 1);
    }
  }

  positionAt(offset: number): SourcePosition {
    let low = 0;
    let high = this.lineStarts.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (this.lineStarts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return {
      offset,
      line: low + 1,
      column: offset - this.lineStarts[low] + 1,
    };
  }
}
