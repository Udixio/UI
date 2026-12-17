// Unit tests of the rules with ESLint's RuleTester, run with: node --test tools/eslint-plugin-udixio/rules.test.mjs
import { RuleTester } from 'eslint';
import { describe, it } from 'node:test';
import tseslint from 'typescript-eslint';
import { createNoImportantTailwindClassesRule } from './rules/no-important-tailwind-classes.mjs';
import { createNoInteractionBackgroundClassesRule } from './rules/no-interaction-background-classes.mjs';
import { createNoNativeButtonsRule } from './rules/no-native-buttons.mjs';
import { createNoRepeatedEyebrowRule } from './rules/no-repeated-eyebrow.mjs';
import { createNoSideStripeRule } from './rules/no-side-stripe.mjs';
import { createNoTailwindClassesRule } from './rules/no-tailwind-classes.mjs';
import { createNoTextStyleClassesRule } from './rules/no-text-style-classes.mjs';
import { createPreferFlexRule } from './rules/prefer-flex.mjs';
import { kebabCase } from './theme-color-keys.mjs';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true }, sourceType: 'module' },
  },
});

const themeColorKeys = new Set(
  [
    'primary',
    'onPrimary',
    'surface',
    'surfaceContainerLow',
    'onSurface',
    'outlineVariant',
    'gradientViolet',
  ].map(kebabCase),
);
const jsx = (className) => `const a = <div className="${className}" />;`;

tester.run('no-tailwind-classes', createNoTailwindClassesRule(themeColorKeys), {
  valid: [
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
  ],
  invalid: [
    {
      code: jsx('bg-blue-500'),
      errors: [{ messageId: 'invalidColor', data: { color: 'blue-500' } }],
    },
    {
      code: jsx('hover:text-slate-900'),
      errors: [{ messageId: 'invalidColor' }],
    },
    {
      code: jsx('bg-brand'),
      errors: [{ messageId: 'invalidColor', data: { color: 'brand' } }],
    },
    { code: jsx('bg-[#635bff]'), errors: [{ messageId: 'customColor' }] },
    { code: jsx('text-[rgb(1,2,3)]'), errors: [{ messageId: 'customColor' }] },
    { code: jsx('border-(--brand)'), errors: [{ messageId: 'invalidColor' }] },
    { code: jsx('bg-surface/70'), errors: [{ messageId: 'colorOpacity' }] },
    { code: jsx('bg-white/10'), errors: [{ messageId: 'colorOpacity' }] },
    {
      code: 'const a = <div className={cn("p-2", ok && "bg-red-500")} />;',
      errors: [{ messageId: 'invalidColor' }],
    },
    {
      code: 'const a = <div className={`p-2 ${x} bg-green-600`} />;',
      errors: [{ messageId: 'invalidColor' }],
    },
    {
      code: 'const base = "bg-pink-500 p-2"; const a = <div className={base} />;',
      errors: [{ messageId: 'invalidColor' }],
    },
    {
      code: "const variants = { a: 'bg-teal-500', b: 'bg-surface' }; const a = <div className={variants[v]} />;",
      errors: [{ messageId: 'invalidColor' }],
    },
    {
      code: 'const c = cva("bg-red-500");',
      errors: [{ messageId: 'invalidColor' }],
    },
    {
      code: 'const a = <Card containerClassName="bg-red-500" />;',
      errors: [{ messageId: 'invalidColor' }],
    },
    {
      code: 'const a = <div className="bg-red-500 text-slate-100" />;',
      errors: [
        { messageId: 'invalidColor', line: 1, column: 27, endColumn: 37 },
        { messageId: 'invalidColor', column: 38 },
      ],
    },
  ],
});

tester.run('no-text-style-classes', createNoTextStyleClassesRule(), {
  valid: [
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
  ],
  invalid: [
    {
      code: jsx('text-sm'),
      errors: [{ messageId: 'invalidClass', data: { className: 'text-sm' } }],
    },
    { code: jsx('md:text-3xl'), errors: [{ messageId: 'invalidClass' }] },
    {
      code: jsx('text-xs text-base text-9xl'),
      errors: Array(3).fill({ messageId: 'invalidClass' }),
    },
    { code: jsx('text-sm/6'), errors: [{ messageId: 'invalidClass' }] },
    { code: jsx('font-bold'), errors: [{ messageId: 'invalidClass' }] },
    {
      code: jsx('font-sans font-serif font-mono'),
      errors: Array(3).fill({ messageId: 'invalidClass' }),
    },
    {
      code: jsx('leading-tight tracking-wide'),
      errors: [{ messageId: 'invalidClass' }, { messageId: 'invalidClass' }],
    },
    { code: jsx('text-[11px]'), errors: [{ messageId: 'invalidClass' }] },
    {
      code: 'const a = <div className={cn("p-2", x && "font-mono")} />;',
      errors: [{ messageId: 'invalidClass' }],
    },
    {
      code: 'const a = <div className={`p-2 ${x} leading-6`} />;',
      errors: [{ messageId: 'invalidClass' }],
    },
  ],
});

tester.run(
  'no-interaction-background-classes',
  createNoInteractionBackgroundClassesRule(),
  {
    valid: [
      jsx('bg-surface hover:text-primary'),
      jsx('peer-hover:bg-primary'),
      jsx('md:bg-surface-container-low'),
      jsx('hover:border-primary focus-visible:ring-2'),
    ],
    invalid: [
      {
        code: jsx('hover:bg-primary'),
        errors: [
          {
            messageId: 'useStateLayer',
            data: { className: 'hover:bg-primary' },
          },
        ],
      },
      {
        code: jsx('md:focus-visible:bg-surface'),
        errors: [{ messageId: 'useStateLayer' }],
      },
      {
        code: jsx('group-hover:bg-surface'),
        errors: [{ messageId: 'useStateLayer' }],
      },
      {
        code: jsx('active:!bg-primary'),
        errors: [{ messageId: 'useStateLayer' }],
      },
      {
        code: jsx('[&:hover]:bg-primary'),
        errors: [{ messageId: 'useStateLayer' }],
      },
      {
        code: 'const a = <a className={cn("p-2", x && "hover:bg-primary")} />;',
        errors: [{ messageId: 'useStateLayer' }],
      },
    ],
  },
);

tester.run(
  'no-important-tailwind-classes',
  createNoImportantTailwindClassesRule(),
  {
    valid: [
      jsx('p-2 hover:bg-surface'),
      jsx('[&>*]:p-2 data-[open=true]:flex'),
    ],
    invalid: [
      {
        code: jsx('!p-2'),
        errors: [{ messageId: 'important', data: { className: '!p-2' } }],
      },
      {
        code: jsx('md:hover:!bg-surface'),
        errors: [{ messageId: 'important' }],
      },
      { code: jsx('p-2!'), errors: [{ messageId: 'important' }] },
      {
        code: 'const a = <div className={cn("p-2", x && "!mt-0")} />;',
        errors: [{ messageId: 'important' }],
      },
    ],
  },
);

tester.run('no-native-buttons', createNoNativeButtonsRule(), {
  valid: [
    'const a = <Button label="Save" />;',
    'const a = <IconButton icon="close" />;',
    'const a = <div>{/* udixio/no-native-buttons -- a slider thumb */}<button role="slider" /></div>;',
    'const a = <div>\n  {/* udixio/no-native-buttons -- a slider thumb */}\n  <button role="slider" />\n</div>;',
    'const a = (\n  // udixio/no-native-buttons -- the browser file picker trigger\n  <button type="button" />\n);',
  ],
  invalid: [
    {
      code: 'const a = <button>Save</button>;',
      errors: [{ messageId: 'preferButton' }],
    },
    {
      code: 'const a = <button type="submit" className="p-2" />;',
      errors: [{ messageId: 'preferButton' }],
    },
    {
      code: 'const a = <div>{/* udixio/no-native-buttons */}<button /></div>;',
      errors: [{ messageId: 'preferButton' }],
    },
    {
      code: 'const a = <div>{/* udixio/no-native-buttons -- reason */}<p>x</p><button /></div>;',
      errors: [{ messageId: 'preferButton' }],
    },
  ],
});

tester.run('prefer-flex', createPreferFlexRule(), {
  valid: [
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
  ],
  invalid: [
    { code: jsx('grid gap-4'), errors: [{ messageId: 'preferFlex' }] },
    {
      code: jsx('grid grid-cols-1 gap-4'),
      errors: [{ messageId: 'preferFlex' }],
    },
    {
      code: jsx('inline-grid place-items-center'),
      errors: [{ messageId: 'preferFlex' }],
    },
    {
      code: jsx('hidden md:grid gap-4'),
      errors: [{ messageId: 'preferFlex' }],
    },
    // A span places the element in its parent's grid; its own children still stack.
    {
      code: jsx('grid gap-3 lg:col-span-8'),
      errors: [{ messageId: 'preferFlex' }],
    },
    {
      code: '<div className="grid gap-2" style={{ color: "red" }} />;',
      errors: [{ messageId: 'preferFlex' }],
    },
    {
      code: 'const a = <div className={cn("grid", open && "gap-4")} />;',
      errors: [{ messageId: 'preferFlex' }],
    },
    {
      code: 'const base = "grid gap-4"; const a = <div className={base} />;',
      errors: [{ messageId: 'preferFlex' }],
    },
  ],
});

const eyebrow = (n) =>
  Array.from(
    { length: n },
    (_, index) =>
      `<p key={${index}} className="uppercase tracking-widest">x</p>`,
  ).join('');

tester.run('no-repeated-eyebrow', createNoRepeatedEyebrowRule(), {
  valid: [
    `const a = <div>${eyebrow(2)}</div>;`,
    'const a = <div><p className="uppercase" /><p className="uppercase" /><p className="uppercase" /></div>;',
    'const a = <div><p className="tracking-wide" /><p className="tracking-wide" /><p className="tracking-wide" /></div>;',
    'const a = <div>{[1, 2, 3].map(() => <p className="uppercase tracking-tight" />)}</div>;',
  ],
  invalid: [
    {
      code: `const a = <div>${eyebrow(3)}</div>;`,
      errors: [{ messageId: 'repeatedEyebrow', data: { count: '3' } }],
    },
    {
      code: `const a = <div>${eyebrow(4)}</div>;`,
      errors: [
        { messageId: 'repeatedEyebrow', data: { count: '3' } },
        { messageId: 'repeatedEyebrow', data: { count: '4' } },
      ],
    },
    {
      code:
        'const a = <div>' +
        Array(3)
          .fill('<p className={cn("uppercase", "tracking-[0.2em]")} />')
          .join('') +
        '</div>;',
      errors: [{ messageId: 'repeatedEyebrow' }],
    },
  ],
});

tester.run('no-side-stripe', createNoSideStripeRule(), {
  valid: [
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
  ],
  invalid: [
    {
      code: jsx('border-l-4 rounded-lg'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('rounded-xl border-l-2'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('border-s-4 rounded-lg'),
      errors: [{ messageId: 'sideStripe' }],
    },
    { code: jsx('border-e-4 rounded'), errors: [{ messageId: 'sideStripe' }] },
    {
      code: jsx('border-t-4 rounded-lg'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('border-r-8 rounded-2xl'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('border-l-[3px] rounded-lg'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('border-l-[0.25rem] rounded-lg'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('md:border-l-4 md:rounded-lg'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('border-l-4 border-primary rounded-lg'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('border-l-4 bg-surface'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: jsx('border-b-3 bg-primary'),
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: 'const a = <div className={cn("p-2 border-l-4", ok && "rounded-lg")} />;',
      errors: [{ messageId: 'sideStripe' }],
    },
    {
      code: 'const a = <div>{/* udixio/no-side-stripe */}<div className="border-l-4 rounded-lg" /></div>;',
      errors: [{ messageId: 'sideStripe' }],
    },
  ],
});
