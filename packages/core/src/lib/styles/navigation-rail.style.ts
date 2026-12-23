import { type ClassNameComponent, cx, defaultClassNames } from '../utils';
import { NavigationRailInterface } from '../interfaces/navigation-rail.interface';

const navigationRailConfig: ClassNameComponent<NavigationRailInterface> = ({
  isExtended,
  alignment,
}) => ({
  // The width bounds are not classes: they are animated inline by the width controller (`createNavigationRailWidthController`),
  // so the rail's classes are the same in both states.
  navigationRail: cx('flex flex-col  start-0 h-full top-0 pt-11 w-fit', {
    'justify-between': alignment == 'middle',
    'justify-start': alignment == 'top',
  }),
  header: cx('flex flex-col gap-1 items-start'),
  menuIcon: 'mx-5',
  // The items keep their content width in both states. Stretching them while collapsed would move them to the width of the
  // segments, which still is the extended rail's width on the first frame of the collapse.
  segments: cx(' flex flex-col  overflow-auto min-w-full mt-10 items-start', {
    'w-full': !isExtended,
    'w-fit': isExtended,
  }),
  footer: cx('mt-auto max-h-[160px] flex flex-col justify-end mx-5 mb-4', {
    'items-center': !isExtended,
    'items-start': isExtended,
  }),
});

export const navigationRailStyle = defaultClassNames<NavigationRailInterface>(
  'navigationRail',
  navigationRailConfig,
);
