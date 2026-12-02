import { TabsInterface } from '../interfaces';
import { type ClassNameComponent, cx, defaultClassNames } from '../utils';

const tabsConfig: ClassNameComponent<TabsInterface> = ({
  scrollable,
  variant,
}) => ({
  // No background: the tabs show the surface they sit on (Material's container is `surface`, the page's own colour),
  // so a row of tabs on a coloured section or a card keeps that colour. A background goes through `className`.
  tabs: cx('border-b border-surface-container-highest', 'flex relative ', {
    'overflow-x-auto': scrollable,
  }),
  indicator: cx(
    'absolute left-0 bottom-0 bg-primary pointer-events-none',
    variant === 'primary' && 'h-[3px] rounded-t',
    variant === 'secondary' && 'h-0.5',
  ),
});

export const tabsStyle = defaultClassNames<TabsInterface>('tabs', tabsConfig);
