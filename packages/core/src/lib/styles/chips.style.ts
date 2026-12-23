import type { ClassNameComponent } from '../utils';
import { cx, defaultClassNames } from '../utils';
import { ChipsInterface } from '../interfaces';

const chipsConfig: ClassNameComponent<ChipsInterface> = ({ scrollable }) => ({
  chips: cx(' flex  gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary', {
    'flex-wrap': !scrollable,
    'overflow-x-auto': scrollable,
  }),
  // The text field that adds chips takes the free end of the row, and little more than a pointer target until it has the focus.
  input: cx(
    'h-8 min-w-6 flex-1 border-b-2 border-transparent bg-transparent text-label-large text-on-surface outline-none focus:min-w-24 focus:border-primary',
  ),
});

export const chipsStyle = defaultClassNames<ChipsInterface>(
  'chips',
  chipsConfig,
);
