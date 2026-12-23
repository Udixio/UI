import {
  type ClassNameComponent,
  cx,
  defaultClassNames,
} from '../utils';
import { NavigationRailItemInterface } from '../interfaces';

const navigationRailItemConfig: ClassNameComponent<
  NavigationRailItemInterface
> = ({ isSelected, icon, label, variant }) => ({
  // The item is clamped to its segments, so a long label cannot widen the collapsed rail: it keeps its content width. Each label
  // takes the type scale of its axis, not of the variant: the label in the pill is label-large and the one under the icon is
  // label-medium, so the font of a label does not change on the first frame of a collapse.
  navigationRailItem: cx(
    ' group/navigation-rail-item flex flex-col  pt-1 pb-1.5 cursor-pointer max-w-full text-label-medium',
    {
      'text-on-surface-variant': !isSelected,
      'text-on-secondary-container': isSelected,
      'gap-2  h-[68px]': variant == 'vertical',
      'gap-0  h-[66px]': variant == 'horizontal',
    },
  ),
  container: cx(
    ' w-fit flex justify-center  relative rounded-full items-center mx-5 text-label-large',
    {
      // The outline shows the selection where forced colours erase the background.
      'bg-secondary-container overflow-hidden forced-colors:outline-2 forced-colors:-outline-offset-2':
        isSelected,
      'gap-2 ': variant == 'horizontal',
      'gap-0 ': variant == 'vertical',
      'p-4': !label,
    },
    label && [
      'px-4',
      {
        'py-1 ': variant == 'vertical',
        'py-4 ': variant == 'horizontal',
      },
    ],
  ),
  stateLayer: cx('rounded-full'),

  icon: cx('size-6 flex'),
  label: cx('w-fit mx-auto text-nowrap'),
});

export const navigationRailItemStyle =
  defaultClassNames<NavigationRailItemInterface>(
    'navigationRailItem',
    navigationRailItemConfig,
  );
