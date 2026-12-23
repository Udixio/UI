import type { RadioGroupInterface } from '../interfaces';
import { type ClassNameComponent, defaultClassNames } from '../utils';

const radioGroupConfig: ClassNameComponent<RadioGroupInterface> = () => ({
  // With a label of one 24px line, the 48px targets of two stacked options touch without overlapping.
  radioGroup: 'flex flex-col gap-6',
});

export const radioGroupStyle = defaultClassNames<RadioGroupInterface>(
  'radioGroup',
  radioGroupConfig,
);
