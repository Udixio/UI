import {
  forEachClassToken,
  reportRange,
  splitVariants,
} from '../class-sources.mjs';

const INTERACTION_VARIANT =
  /^(?:group-)?(?:hover|focus|focus-visible|active)(?:\/[\w-]+)?$/;
const ARBITRARY_INTERACTION_VARIANT =
  /(?:^|[&:])(?:hover|focus|focus-visible|active)(?:$|[^\w-])/;

/** Require interaction backgrounds to use a StateLayer on the interactive element. */
export function createNoInteractionBackgroundClassesRule() {
  return {
    meta: {
      type: 'problem',
      docs: {
        description: 'require StateLayer for interaction background feedback',
      },
      schema: [],
      messages: {
        useStateLayer:
          '`{{className}}` sets an interaction background directly. Use a `StateLayer` on the interactive element instead.',
      },
    },
    create(context) {
      return {
        Program() {
          forEachClassToken(context.sourceCode, (token, start, end) => {
            const parts = splitVariants(token);
            const utility =
              parts.pop()?.replace(/^!+/, '').replace(/^-/, '') ?? '';
            if (!utility.startsWith('bg-')) return;
            if (!parts.some(isInteractionVariant)) return;
            reportRange(context, start, end, 'useStateLayer', {
              className: token,
            });
          });
        },
      };
    },
  };
}

function isInteractionVariant(variant) {
  const normalized = variant.replace(/^!+/, '');
  if (normalized.startsWith('peer-')) return false;
  if (INTERACTION_VARIANT.test(normalized)) return true;
  return (
    normalized.includes('[') && ARBITRARY_INTERACTION_VARIANT.test(normalized)
  );
}
