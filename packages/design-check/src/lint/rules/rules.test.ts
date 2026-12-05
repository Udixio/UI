import { describe, expect, it } from 'vitest';
import {
  CONTEXT,
  expectViolations,
  jsx,
  violationsOf,
} from '../../test-support/lint-rule';
import { noImportantTailwindClasses } from './no-important-tailwind-classes';
import { noInteractionBackgroundClasses } from './no-interaction-background-classes';
import { noNativeButtons } from './no-native-buttons';
import { noRepeatedEyebrow } from './no-repeated-eyebrow';
import { noSideStripe } from './no-side-stripe';
import { noTailwindClasses } from './no-tailwind-classes';
import { noTextStyleClasses } from './no-text-style-classes';
import { preferFlex } from './prefer-flex';
import { RULES } from './index';

describe('RULES', () => {
  it('lists the eight rules, each under a stable name', () => {
    expect(RULES.map((rule) => rule.name)).toEqual([
      'no-tailwind-classes',
      'no-text-style-classes',
      'no-interaction-background-classes',
      'no-side-stripe',
      'no-important-tailwind-classes',
      'no-native-buttons',
      'prefer-flex',
      'no-repeated-eyebrow',
    ]);
  });

  it('gives the errors of the lab FAIL and its warnings WARN', () => {
    expect(
      Object.fromEntries(RULES.map((rule) => [rule.name, rule.level])),
    ).toEqual({
      'no-tailwind-classes': 'FAIL',
      'no-text-style-classes': 'FAIL',
      'no-interaction-background-classes': 'FAIL',
      'no-side-stripe': 'FAIL',
      'no-important-tailwind-classes': 'WARN',
      'no-native-buttons': 'WARN',
      'prefer-flex': 'WARN',
      'no-repeated-eyebrow': 'WARN',
    });
  });
});

describe('no-tailwind-classes', () => {
  it.each([
    jsx('bg-surface text-on-surface border-outline-variant'),
    jsx('md:hover:bg-surface-container-low from-gradient-violet to-primary'),
    jsx(
      'border-t border-b-2 text-balance bg-linear-to-r bg-cover shadow-md ring-2 text-transparent',
    ),
    'const a = <div className={cn("bg-surface", open && "text-primary")} />;',
    'const a = <div className={`bg-surface ${x} border-outline-variant`} />;',
    // Not a class string: a comparison, and a plain string.
    "const a = <div className={tone === 'bg-red-500' ? 'bg-surface' : 'bg-primary'} />;",
    "const label = 'bg-red-500'; const a = <div title={label} />;",
  ])('accepts %s', (source) => {
    expect(violationsOf(noTailwindClasses, source)).toEqual([]);
  });

  it.each([
    [jsx('bg-blue-500'), ['`blue-500` is not one of this theme']],
    [jsx('hover:text-slate-900'), ['is not one of this theme']],
    [jsx('bg-brand'), ['`brand` is not one of this theme']],
    [jsx('bg-[#635bff]'), ['uses a custom color value']],
    [jsx('text-[rgb(1,2,3)]'), ['uses a custom color value']],
    [jsx('border-(--brand)'), ['is not one of this theme']],
    [jsx('bg-surface/70'), ['applies opacity to a color']],
    [jsx('bg-white/10'), ['applies opacity to a color']],
    [
      'const a = <div className={cn("p-2", ok && "bg-red-500")} />;',
      ['is not one of this theme'],
    ],
    [
      'const a = <div className={`p-2 ${x} bg-green-600`} />;',
      ['is not one of this theme'],
    ],
    [
      'const base = "bg-pink-500 p-2"; const a = <div className={base} />;',
      ['is not one of this theme'],
    ],
    [
      "const variants = { a: 'bg-teal-500', b: 'bg-surface' }; const a = <div className={variants[v]} />;",
      ['is not one of this theme'],
    ],
    ['const c = cva("bg-red-500");', ['is not one of this theme']],
    [
      'const a = <Card containerClassName="bg-red-500" />;',
      ['is not one of this theme'],
    ],
  ])('objects to %s', (source, fragments) => {
    expectViolations(noTailwindClasses, source, fragments);
  });

  it('reports each class where it starts', () => {
    const violations = violationsOf(
      noTailwindClasses,
      'const a = <div className="bg-red-500 text-slate-100" />;',
    );
    expect(
      violations.map(({ position }) => [position.line, position.column]),
    ).toEqual([
      [1, 27],
      [1, 38],
    ]);
  });

  it('reports the line of a class on a later line', () => {
    const [violation] = violationsOf(
      noTailwindClasses,
      'const a = (\n  <div\n    className="p-2 bg-red-500"\n  />\n);',
    );
    expect(violation.position).toMatchObject({ line: 3, column: 20 });
  });
});

describe('no-text-style-classes', () => {
  it.each([
    jsx('text-body-medium text-on-surface'),
    jsx('md:text-display-large text-primary/80 text-left text-center'),
    jsx('text-transparent text-current bg-clip-text'),
    jsx('p-4 flex rounded-lg'),
    // Typographic utilities the type roles do not own.
    jsx('tabular-nums slashed-zero ordinal'),
    jsx(
      'truncate line-clamp-2 whitespace-nowrap sm:whitespace-pre break-words',
    ),
    jsx('text-wrap text-balance text-pretty text-nowrap text-ellipsis'),
    jsx('underline no-underline decoration-dotted underline-offset-4'),
    jsx('hover:underline italic uppercase lowercase capitalize'),
    jsx('text-left text-center text-right text-start text-end text-justify'),
    'const a = <div className={cn("text-title-small", x && "text-headline-large")} />;',
    "const a = <div className={size === 'text-sm' ? 'text-body-small' : 'text-body-large'} />;",
  ])('accepts %s', (source) => {
    expect(violationsOf(noTextStyleClasses, source)).toEqual([]);
  });

  it.each([
    [jsx('text-sm'), 1],
    [jsx('md:text-3xl'), 1],
    [jsx('text-xs text-base text-9xl'), 3],
    [jsx('text-sm/6'), 1],
    [jsx('font-bold'), 1],
    [jsx('font-sans font-serif font-mono'), 3],
    [jsx('leading-tight tracking-wide'), 2],
    [jsx('text-[11px]'), 1],
    ['const a = <div className={cn("p-2", x && "font-mono")} />;', 1],
    ['const a = <div className={`p-2 ${x} leading-6`} />;', 1],
  ])('objects to %s', (source, count) => {
    expect(violationsOf(noTextStyleClasses, source)).toHaveLength(count);
  });

  it('names the class and the roles to use', () => {
    const [violation] = violationsOf(noTextStyleClasses, jsx('text-sm'));
    expect(violation.message).toContain('`text-sm`');
    expect(violation.message).toContain('`text-<role>-<size>`');
  });
});

describe('no-interaction-background-classes', () => {
  it.each([
    jsx('bg-surface hover:text-primary'),
    jsx('peer-hover:bg-primary'),
    jsx('md:bg-surface-container-low'),
    jsx('hover:border-primary focus-visible:ring-2'),
  ])('accepts %s', (source) => {
    expect(violationsOf(noInteractionBackgroundClasses, source)).toEqual([]);
  });

  it.each([
    jsx('hover:bg-primary'),
    jsx('md:focus-visible:bg-surface'),
    jsx('group-hover:bg-surface'),
    jsx('active:!bg-primary'),
    jsx('[&:hover]:bg-primary'),
    'const a = <a className={cn("p-2", x && "hover:bg-primary")} />;',
  ])('objects to %s', (source) => {
    expect(violationsOf(noInteractionBackgroundClasses, source)).toHaveLength(
      1,
    );
  });

  it('names the class and the StateLayer', () => {
    const [violation] = violationsOf(
      noInteractionBackgroundClasses,
      jsx('hover:bg-primary'),
    );
    expect(violation.message).toContain('`hover:bg-primary`');
    expect(violation.message).toContain('`StateLayer`');
  });
});

describe('no-important-tailwind-classes', () => {
  it.each([
    jsx('p-2 hover:bg-surface'),
    jsx('[&>*]:p-2 data-[open=true]:flex'),
  ])('accepts %s', (source) => {
    expect(violationsOf(noImportantTailwindClasses, source)).toEqual([]);
  });

  it.each([
    jsx('!p-2'),
    jsx('md:hover:!bg-surface'),
    jsx('p-2!'),
    'const a = <div className={cn("p-2", x && "!mt-0")} />;',
  ])('objects to %s', (source) => {
    expect(violationsOf(noImportantTailwindClasses, source)).toHaveLength(1);
  });

  it('names the class', () => {
    const [violation] = violationsOf(noImportantTailwindClasses, jsx('!p-2'));
    expect(violation.message).toContain('`!p-2`');
  });
});

describe('no-native-buttons', () => {
  it.each([
    'const a = <Button label="Save" />;',
    'const a = <IconButton icon="close" />;',
    'const a = <div>{/* udixio/no-native-buttons -- a slider thumb */}<button role="slider" /></div>;',
    'const a = <div>\n  {/* udixio/no-native-buttons -- a slider thumb */}\n  <button role="slider" />\n</div>;',
    'const a = (\n  // udixio/no-native-buttons -- the browser file picker trigger\n  <button type="button" />\n);',
  ])('accepts %s', (source) => {
    expect(violationsOf(noNativeButtons, source)).toEqual([]);
  });

  it.each([
    'const a = <button>Save</button>;',
    'const a = <button type="submit" className="p-2" />;',
    'const a = <div>{/* udixio/no-native-buttons */}<button /></div>;',
    'const a = <div>{/* udixio/no-native-buttons -- reason */}<p>x</p><button /></div>;',
  ])('objects to %s', (source) => {
    expect(violationsOf(noNativeButtons, source)).toHaveLength(1);
  });

  it('names the controls of the installed adapter', () => {
    const [violation] = violationsOf(
      noNativeButtons,
      'const a = <button>Save</button>;',
    );
    expect(violation.message).toBe(
      'Consider using `Button` or `IconButton` from `@udixio/ui-react` instead of a native `<button>`.',
    );
  });

  it('says nothing when the project has no Udixio UI adapter', () => {
    expect(
      violationsOf(noNativeButtons, 'const a = <button>Save</button>;', {
        ...CONTEXT,
        uiAdapter: null,
      }),
    ).toEqual([]);
  });

  it('does not take a component that has button in its name for a native button', () => {
    expect(
      violationsOf(noNativeButtons, 'const a = <ui.button>x</ui.button>;'),
    ).toEqual([]);
  });
});

describe('prefer-flex', () => {
  it.each([
    jsx('flex flex-col gap-4'),
    jsx('grid grid-cols-2 gap-4'),
    jsx('grid gap-4 md:grid-cols-3'),
    jsx('grid grid-cols-1 gap-4 lg:grid-cols-12'),
    jsx('grid grid-cols-[1fr_auto_1fr]'),
    jsx('grid grid-rows-3 gap-2'),
    jsx('grid grid-flow-col auto-cols-fr'),
    jsx('grid grid-cols-subgrid'),
    jsx('hidden md:flex'),
    '<div className="grid gap-2" style={{ gridTemplateColumns: "1fr 2fr" }} />;',
    '<div className="grid gap-2" style={style} />;',
    '<div className="p-2" />;',
  ])('accepts %s', (source) => {
    expect(violationsOf(preferFlex, source)).toEqual([]);
  });

  it.each([
    jsx('grid gap-4'),
    jsx('grid grid-cols-1 gap-4'),
    jsx('inline-grid place-items-center'),
    jsx('hidden md:grid gap-4'),
    // A span places the element in its parent's grid; its own children still stack.
    jsx('grid gap-3 lg:col-span-8'),
    '<div className="grid gap-2" style={{ color: "red" }} />;',
    'const a = <div className={cn("grid", open && "gap-4")} />;',
    'const base = "grid gap-4"; const a = <div className={base} />;',
  ])('objects to %s', (source) => {
    expect(violationsOf(preferFlex, source)).toHaveLength(1);
  });

  it('reads a grid property of a style written in CSS case', () => {
    expect(
      violationsOf(
        preferFlex,
        '<div className="grid" style={{ "grid-template-columns": "1fr 2fr" }} />;',
      ),
    ).toEqual([]);
  });

  it('takes a style with a spread for a real grid', () => {
    expect(
      violationsOf(preferFlex, '<div className="grid" style={{ ...base }} />;'),
    ).toEqual([]);
  });
});

describe('no-repeated-eyebrow', () => {
  const eyebrow = (count: number): string =>
    Array.from(
      { length: count },
      (_, index) =>
        `<p key={${index}} className="uppercase tracking-widest">x</p>`,
    ).join('');

  it.each([
    `const a = <div>${eyebrow(2)}</div>;`,
    'const a = <div><p className="uppercase" /><p className="uppercase" /><p className="uppercase" /></div>;',
    'const a = <div><p className="tracking-wide" /><p className="tracking-wide" /><p className="tracking-wide" /></div>;',
    'const a = <div>{[1, 2, 3].map(() => <p className="uppercase tracking-tight" />)}</div>;',
  ])('accepts %s', (source) => {
    expect(violationsOf(noRepeatedEyebrow, source)).toEqual([]);
  });

  it('objects to the third eyebrow', () => {
    expectViolations(noRepeatedEyebrow, `const a = <div>${eyebrow(3)}</div>;`, [
      'eyebrow label number 3 in this file',
    ]);
  });

  it('objects to each eyebrow past the second', () => {
    expectViolations(noRepeatedEyebrow, `const a = <div>${eyebrow(4)}</div>;`, [
      'number 3',
      'number 4',
    ]);
  });

  it('counts the classes of a helper call as the classes of the element', () => {
    expect(
      violationsOf(
        noRepeatedEyebrow,
        'const a = <div>' +
          Array(3)
            .fill('<p className={cn("uppercase", "tracking-[0.2em]")} />')
            .join('') +
          '</div>;',
      ),
    ).toHaveLength(1);
  });
});

describe('no-side-stripe', () => {
  it.each([
    jsx('border-l rounded-lg'),
    jsx('border rounded-lg'),
    jsx('border-2 rounded-lg'),
    jsx('border-l-primary rounded-lg'),
    jsx('border-b-2 bg-surface'),
    jsx('border-b-2 border-primary'),
    jsx('border-l-4 pl-4'),
    jsx('border-l-4 rounded-none'),
    jsx('border-t bg-surface'),
    jsx('border-l-2 bg-surface'),
    jsx('border-l-[1px] rounded-md'),
    jsx('border-l-4 bg-none'),
    'const a = <div>{/* udixio/no-side-stripe -- a tab indicator */}<div className="border-b-2 rounded-t-lg" /></div>;',
    'const a = (\n  // udixio/no-side-stripe -- the active tab marker\n  <div className="border-b-4 bg-surface" />\n);',
  ])('accepts %s', (source) => {
    expect(violationsOf(noSideStripe, source)).toEqual([]);
  });

  it.each([
    jsx('border-l-4 rounded-lg'),
    jsx('rounded-xl border-l-2'),
    jsx('border-s-4 rounded-lg'),
    jsx('border-e-4 rounded'),
    jsx('border-t-4 rounded-lg'),
    jsx('border-r-8 rounded-2xl'),
    jsx('border-l-[3px] rounded-lg'),
    jsx('border-l-[0.25rem] rounded-lg'),
    jsx('md:border-l-4 md:rounded-lg'),
    jsx('border-l-4 border-primary rounded-lg'),
    jsx('border-l-4 bg-surface'),
    jsx('border-b-3 bg-primary'),
    'const a = <div className={cn("p-2 border-l-4", ok && "rounded-lg")} />;',
    'const a = <div>{/* udixio/no-side-stripe */}<div className="border-l-4 rounded-lg" /></div>;',
  ])('objects to %s', (source) => {
    expect(violationsOf(noSideStripe, source)).toHaveLength(1);
  });
});
