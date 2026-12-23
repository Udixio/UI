import type { RadioInterface } from '../interfaces';
import { type ClassNameComponent, cx, defaultClassNames } from '../utils';

/**
 * The ring and the dot follow the native input's `:checked` state through `group-has-[input:checked]` variants of the root,
 * as the checkbox does: a radio drawn by the server shows its state with no script, and the option that a click deselects
 * is redrawn by the browser itself. The dot is only a background, which forced colours repaint with the canvas: it takes a
 * system colour, which they keep.
 */
const radioConfig: ClassNameComponent<RadioInterface> = ({
  isDisabled,
  isInvalid,
}) => {
  const isError = isInvalid && !isDisabled;

  return {
    radio: cx(
      'group/radio relative inline-flex size-5 shrink-0 cursor-pointer items-center justify-center overflow-visible',
      "has-[:focus-visible]:after:pointer-events-none has-[:focus-visible]:after:absolute has-[:focus-visible]:after:left-1/2 has-[:focus-visible]:after:top-1/2 has-[:focus-visible]:after:size-10 has-[:focus-visible]:after:-translate-x-1/2 has-[:focus-visible]:after:-translate-y-1/2 has-[:focus-visible]:after:rounded-full has-[:focus-visible]:after:outline has-[:focus-visible]:after:outline-2 has-[:focus-visible]:after:outline-offset-2 has-[:focus-visible]:after:outline-primary has-[:focus-visible]:after:content-['']",
      isDisabled && 'pointer-events-none opacity-[0.38]',
    ),
    input:
      'absolute left-1/2 top-1/2 z-10 size-12 -translate-x-1/2 -translate-y-1/2 cursor-pointer opacity-0',
    outline: cx(
      'pointer-events-none absolute inset-0 rounded-full border-2 transition-colors duration-200',
      isDisabled && 'border-on-surface',
      isError && 'border-error',
      !isDisabled &&
        !isInvalid &&
        'border-on-surface-variant group-hover/radio:border-on-surface group-has-[:focus-visible]/radio:border-on-surface group-has-[input:checked]/radio:border-primary',
    ),
    dot: cx(
      'pointer-events-none size-2.5 scale-0 rounded-full transition-[scale] duration-[var(--udx-motion-spring-fast-effects-duration,150ms)] ease-[var(--udx-motion-spring-fast-effects-easing,cubic-bezier(0.31,0.94,0.34,1))] group-has-[input:checked]/radio:scale-100 motion-reduce:transition-none [html[data-motion-policy=reduce]_&]:transition-none',
      isDisabled && 'bg-on-surface forced-colors:bg-[GrayText]',
      isError && 'bg-error forced-colors:bg-[Highlight]',
      !isDisabled && !isInvalid && 'bg-primary forced-colors:bg-[Highlight]',
    ),
    stateLayer:
      'state-ripple-group-[radio] absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full',
  };
};

export const radioStyle = defaultClassNames<RadioInterface>(
  'radio',
  radioConfig,
);
