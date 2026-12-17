import { forEachClassToken, reportRange } from '../class-sources.mjs';

const COLOR_UTILITY =
  '(?:bg|text|border(?:-(?:x|y|s|e|t|r|b|l))?|divide(?:-(?:x|y))?|ring(?:-offset)?|shadow|outline|decoration|accent|caret|fill|stroke|placeholder|from|via|to)';
const TAILWIND_PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const PALETTE_CLASS = new RegExp(
  `^${COLOR_UTILITY}-((?:${TAILWIND_PALETTE})-(?:50|[1-9]\\d{2}))(?:/\\d{1,3})?$`,
);
const THEME_COLOR_CLASS = new RegExp(`^(${COLOR_UTILITY})-(.+)$`);
const RAW_PALETTE_VALUE = new RegExp(
  `^(?:${TAILWIND_PALETTE})-\\d+(?:/\\d{1,3})?$`,
);
const COLOR_OPACITY_SUFFIX =
  /\/(?:\d+(?:\.\d+)?%?|\[(?:\d+(?:\.\d+)?|\.\d+)%?\])$/;
const ARBITRARY_COLOR_VALUE =
  /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b|color:|(?:color|color-mix|(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch))\(|var\()/i;
const CSS_NAMED_COLORS = new Set(
  ' aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen transparent currentcolor'
    .trim()
    .split(/\s+/),
);

/**
 * Colours come from the theme: a class that sets a colour must name one of the project's colour tokens,
 * without an opacity suffix. No Tailwind palette (`bg-blue-500`), no arbitrary value (`text-[#fff]`).
 */
export function createNoTailwindClassesRule(themeColorKeys) {
  return {
    meta: {
      type: 'problem',
      docs: {
        description:
          'require theme color tokens without color opacity modifiers',
      },
      schema: [],
      messages: {
        invalidColor:
          "`{{color}}` is not one of this theme's colours. Use a theme token instead.",
        customColor:
          '`{{className}}` uses a custom color value. Use a theme token instead.',
        colorOpacity:
          '`{{className}}` applies opacity to a color. Use the theme color token without an opacity suffix.',
      },
    },
    create(context) {
      return {
        Program() {
          forEachClassToken(context.sourceCode, (token, start, end) => {
            const utility = utilityAfterVariants(token).replace(/^!/, '');

            if (arbitraryColorValue(utility)) {
              reportRange(context, start, end, 'customColor', {
                className: token,
              });
              return;
            }

            const customPropertyColor = customPropertyColorValue(utility);
            if (customPropertyColor) {
              reportRange(context, start, end, 'invalidColor', {
                color: customPropertyColor,
              });
              return;
            }

            if (usesColorOpacity(utility)) {
              reportRange(context, start, end, 'colorOpacity', {
                className: token,
              });
              return;
            }

            const rawPalette = PALETTE_CLASS.exec(utility)?.[1];
            const colorKey = rawPalette ?? themeColorKey(utility);
            if (!colorKey || (!rawPalette && themeColorKeys.has(colorKey)))
              return;

            reportRange(context, start, end, 'invalidColor', {
              color: colorKey,
            });
          });
        },
      };
    },
  };
}

function usesColorOpacity(utility) {
  const suffix = COLOR_OPACITY_SUFFIX.exec(utility);
  if (!suffix) return false;

  const baseUtility = utility.slice(0, suffix.index);
  const colorClass = THEME_COLOR_CLASS.exec(baseUtility);
  if (!colorClass) return false;

  const value = colorClass[2];
  if (/^(?:transparent|current|inherit)$/.test(value)) return true;
  if (PALETTE_CLASS.test(baseUtility) || themeColorKey(baseUtility))
    return true;
  if (!value.startsWith('[')) return false;

  return /^(?:#|color:|(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\(|var\()/i.test(
    value.slice(1),
  );
}

function customPropertyColorValue(utility) {
  const baseUtility = utility.replace(COLOR_OPACITY_SUFFIX, '');
  const colorClass = THEME_COLOR_CLASS.exec(baseUtility);
  if (!colorClass || !/^\(--[\w-]+\)$/.test(colorClass[2])) return null;
  return colorClass[2];
}

function arbitraryColorValue(utility) {
  const baseUtility = utility.replace(COLOR_OPACITY_SUFFIX, '');
  const colorClass = THEME_COLOR_CLASS.exec(baseUtility);
  if (!colorClass) return null;

  const value = colorClass[2];
  if (!value.startsWith('[') || !value.endsWith(']')) return null;

  const colorValue = value.slice(1, -1).replaceAll('_', ' ');
  return ARBITRARY_COLOR_VALUE.test(colorValue) ||
    CSS_NAMED_COLORS.has(colorValue.toLowerCase())
    ? colorValue
    : null;
}

function utilityAfterVariants(className) {
  let bracketDepth = 0;
  let lastVariantSeparator = -1;

  for (let index = 0; index < className.length; index += 1) {
    if (className[index] === '[') bracketDepth += 1;
    else if (className[index] === ']')
      bracketDepth = Math.max(0, bracketDepth - 1);
    else if (className[index] === ':' && bracketDepth === 0) {
      lastVariantSeparator = index;
    }
  }

  return className.slice(lastVariantSeparator + 1);
}

function themeColorKey(utility) {
  const match = THEME_COLOR_CLASS.exec(utility);
  if (!match) return null;

  const value = match[2];
  if (value.startsWith('[')) return null;
  const key = value.split('/')[0];
  if (RAW_PALETTE_VALUE.test(value) || nonColorValue(match[1], key))
    return null;
  return key;
}

function nonColorValue(prefix, value) {
  if (/^(?:transparent|current|inherit)$/.test(value)) return true;
  if (prefix === 'bg') {
    return /^(?:fixed|local|scroll|auto|cover|contain|none|clip(?:-.+)?|origin-.+|repeat(?:-.+)?|size(?:-.+)?|position(?:-.+)?|gradient-to-.+|linear-.+|radial.*|conic.*|blend-.+|opacity-\d+|(?:bottom|center|left|right|top))$/.test(
      value,
    );
  }
  if (prefix === 'text') {
    return (
      /^(?:xs|sm|base|lg|xl|\d+xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|indent-.+|uppercase|lowercase|capitalize|normal-case|opacity-\d+)$/.test(
        value,
      ) ||
      /^(?:display|headline|title|body|label)-(?:large|medium|small)$/.test(
        value,
      )
    );
  }
  if (prefix.startsWith('border') || prefix.startsWith('divide')) {
    if (prefix === 'border' && /^(?:x|y|s|e|t|r|b|l)$/.test(value)) return true;
    if (prefix === 'border' && /^spacing(?:-.+)?$/.test(value)) return true;
    if (prefix === 'divide' && /^(?:x|y)$/.test(value)) return true;
    return /^(?:0|2|4|8|solid|dashed|dotted|double|hidden|none|collapse|separate)$/.test(
      value,
    );
  }
  if (prefix.startsWith('ring')) {
    return /^(?:0|1|2|4|8|inset|offset-\d+)$/.test(value);
  }
  if (prefix === 'shadow')
    return /^(?:2xs|xs|sm|md|lg|xl|2xl|inner|none|\d+)$/.test(value);
  if (prefix === 'outline')
    return /^(?:0|1|2|4|8|none|dashed|dotted|double|offset-\d+)$/.test(value);
  if (prefix === 'decoration')
    return /^(?:auto|from-font|solid|double|dotted|dashed|wavy|0|1|2|4|8|none)$/.test(
      value,
    );
  if (prefix === 'accent' || prefix === 'caret')
    return /^(?:auto|transparent|current|inherit)$/.test(value);
  if (prefix === 'fill' || prefix === 'stroke')
    return /^(?:none|current|inherit|0|1|2|3|4|5|6|7|8|9|10)$/.test(value);
  if (prefix === 'from' || prefix === 'via' || prefix === 'to')
    return /^\d{1,3}%$/.test(value);
  return false;
}
