/**
 * A reason given in a comment right before the button turns the rule off for it:
 * `{/* udixio/no-native-buttons -- a slider thumb *\/}` in JSX, or the same comment as a JS block or line comment.
 */
const EXCEPTIONS = [
  /\{\s*\/\*\s*udixio\/no-native-buttons\s+--\s*([\s\S]*?)\s*\*\/\s*\}\s*$/,
  /\/\*\s*udixio\/no-native-buttons\s+--\s*([\s\S]*?)\s*\*\/\s*$/,
  /\/\/\s*udixio\/no-native-buttons\s+--\s*(.*?)\s*\n\s*$/,
];

/** Prefer the Udixio action components over a native `<button>`, with documented specialised exceptions. */
export function createNoNativeButtonsRule() {
  return {
    meta: {
      type: 'suggestion',
      docs: {
        description:
          'prefer Udixio action components over native buttons, with documented specialised exceptions',
      },
      schema: [],
      messages: {
        preferButton:
          'Consider using `Button` or `IconButton` from `@udixio/ui-react` instead of a native `<button>`.',
      },
    },
    create(context) {
      const { sourceCode } = context;

      return {
        JSXOpeningElement(node) {
          if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'button')
            return;
          const preceding = sourceCode.text.slice(0, node.range[0]);
          const reason = EXCEPTIONS.map((pattern) =>
            preceding.match(pattern)?.[1]?.trim(),
          ).find(Boolean);
          if (reason) return;
          context.report({ node: node.name, messageId: 'preferButton' });
        },
      };
    },
  };
}
