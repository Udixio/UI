import {
  forEachClassToken,
  reportRange,
  splitVariants,
} from '../class-sources.mjs';

/** Warn when a Tailwind class forces precedence with its `!` modifier. */
export function createNoImportantTailwindClassesRule() {
  return {
    meta: {
      type: 'problem',
      docs: { description: 'discourage Tailwind important modifiers' },
      schema: [],
      messages: {
        important:
          "`{{className}}` uses Tailwind's `!` important modifier. Prefer resolving the conflicting styles.",
      },
    },
    create(context) {
      return {
        Program() {
          forEachClassToken(context.sourceCode, (token, start, end) => {
            const utility = splitVariants(token).at(-1);
            if (!utility.startsWith('!') && !utility.endsWith('!')) return;
            reportRange(context, start, end, 'important', { className: token });
          });
        },
      };
    },
  };
}
