import { describe, expect, it } from 'vitest';
import { reactFile } from '../test-support/lint-rule';
import { reactExtractor } from './extract-react';

const tokens = (source: string): string[] =>
  reactFile(source).classTokens.map((token) => token.text);

describe('reactExtractor: the class strings of a file', () => {
  it('reads a literal, a template, a conditional, a helper call, an array and an object', () => {
    expect(tokens('const a = <p className="a b" />;')).toEqual(['a', 'b']);
    expect(tokens('const a = <p className={`c ${x} d`} />;')).toEqual([
      'c',
      'd',
    ]);
    expect(tokens("const a = <p className={x ? 'e' : 'f'} />;")).toEqual([
      'e',
      'f',
    ]);
    expect(tokens("const a = <p className={cn('g', x && 'h')} />;")).toEqual([
      'g',
      'h',
    ]);
    expect(tokens("const a = <p className={['i', 'j']} />;")).toEqual([
      'i',
      'j',
    ]);
    expect(tokens("const a = <p className={{ k: x, 'l m': y }} />;")).toEqual([
      'l',
      'm',
    ]);
  });

  it('follows an identifier to the strings it is bound to, and not the name of an object key', () => {
    expect(
      tokens(
        "const k = 'dropped'; const base = 'x y'; const a = <p className={{ k: base }} />;",
      ),
    ).toEqual(['x', 'y']);
  });

  it('follows a shorthand property to its binding', () => {
    expect(
      tokens("const on = 'a'; const a = <p className={{ on }} />;"),
    ).toEqual(['a']);
  });

  it('resolves a name in the scope of its reference, not to another binding of the same name', () => {
    expect(
      tokens(
        "const Chip = () => { const tone = 'bg-blue-500'; return <p>{tone}</p>; }; const Card = ({ tone }: { tone: string }) => <div className={tone} />;",
      ),
    ).toEqual([]);
    expect(
      tokens(
        "const tone = 'a'; const Card = () => { const tone = 'b c'; return <div className={tone} />; };",
      ),
    ).toEqual(['b', 'c']);
  });

  it('does not loop on an identifier bound to itself', () => {
    expect(tokens('let a = a; const b = <p className={a} />;')).toEqual([]);
  });

  it('takes the arguments of a class helper called outside any element', () => {
    expect(tokens("const v = cva('p-2', { variants: { a: 'm-2' } });")).toEqual(
      ['p-2', 'm-2'],
    );
    expect(tokens("const v = utils.cn('p-2');")).toEqual(['p-2']);
  });

  it('reads the arguments of a class helper only: the arguments of any other call are not class strings', () => {
    expect(
      tokens("const a = <p className={format('bg-blue-500')} />;"),
    ).toEqual([]);
    expect(
      tokens("const a = <p className={cn(format('bg-blue-500'), 'p-2')} />;"),
    ).toEqual(['p-2']);
  });

  it('keeps out the strings that only decide a branch', () => {
    expect(
      tokens("const a = <p className={tone === 'bg-x' ? 'p-1' : 'p-2'} />;"),
    ).toEqual(['p-1', 'p-2']);
    expect(
      tokens("const a = <p className={'k' in o ? 'p-1' : 'p-2'} />;"),
    ).toEqual(['p-1', 'p-2']);
    expect(tokens("const a = <p className={x && 'p-1'} />;")).toEqual(['p-1']);
  });

  it('reads the class attributes of a component, whatever they are called', () => {
    expect(
      tokens(
        'const a = <Card className="a" containerClassName="b" classNames="c" class="d" title="e" />;',
      ),
    ).toEqual(['a', 'b', 'c', 'd']);
  });

  it('gives each class once even when two attributes reach it', () => {
    expect(
      tokens("const s = 'a'; const x = <p className={s} class={s} />;"),
    ).toEqual(['a']);
  });

  it('reads a plain script as well as a TSX one', () => {
    const extraction = reactExtractor.extract(
      'a.js',
      "export const a = <p className='x' />;",
    );
    expect(extraction.status).toBe('ok');
  });
});

describe('reactExtractor: the elements of a file', () => {
  const [section, link] = reactFile(
    'const a = (\n  <section id="top" hidden>\n    Hello <a.b href={url} className="x" style={{ gridTemplateColumns: 1, color: c }}>go</a.b>\n  </section>\n);',
  ).elements;

  it('names the tag as written and says where it starts', () => {
    expect(section.name).toBe('section');
    expect(section.position).toMatchObject({ line: 2, column: 4 });
    expect(link.name).toBe('a.b');
  });

  it('keeps the attributes with their static values', () => {
    expect([...section.attributes]).toEqual([
      ['id', 'top'],
      ['hidden', null],
    ]);
    expect(link.attributes.get('href')).toBeNull();
  });

  it('keeps the text written inside an element', () => {
    expect(section.text).toBe('Hello');
    expect(link.text).toBe('go');
  });

  it('reads the properties of an inline style', () => {
    expect(link.style).toEqual({
      properties: ['gridTemplateColumns', 'color'],
      dynamic: false,
    });
    expect(section.style).toBeNull();
  });

  it('flags an inline style it cannot read', () => {
    const [spread, variable, quoted] = reactFile(
      '<><p style={{ ...a }} /><p style={s} /><p style="x" /></>;',
    ).elements;
    expect(spread.style).toEqual({ properties: [], dynamic: true });
    expect(variable.style).toEqual({ properties: [], dynamic: true });
    expect(quoted.style).toEqual({ properties: [], dynamic: false });
  });

  it('gives the classes of the element alone, not those of its children', () => {
    const [outer, inner] = reactFile(
      'const a = <div className="a"><p className="b" /></div>;',
    ).elements;
    expect(outer.classTokens.map((token) => token.text)).toEqual(['a']);
    expect(inner.classTokens.map((token) => token.text)).toEqual(['b']);
  });
});

describe('reactExtractor: what it cannot read', () => {
  it('reports the line of a syntax error', () => {
    expect(
      reactExtractor.extract('a.tsx', 'const a = 1;\nconst b = <div;\n'),
    ).toMatchObject({ status: 'error', line: 2 });
  });

  it('says that an Angular component with an inline template is unsupported', () => {
    expect(
      reactExtractor.extract(
        'a.component.ts',
        "@Component({ selector: 'a', template: '<p class=\"x\"></p>' }) class A {}",
      ),
    ).toEqual({ status: 'unsupported', framework: 'angular' });
  });

  it('reads an Angular component with a template file as a plain script', () => {
    expect(
      reactExtractor.extract(
        'a.component.ts',
        "@Component({ selector: 'a', templateUrl: './a.html' }) class A {}",
      ).status,
    ).toBe('ok');
  });
});
