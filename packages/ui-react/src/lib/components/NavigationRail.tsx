'use client';

import {
  Children,
  cloneElement,
  type Dispatch,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  getNextNavigationRailExtended,
  type NavigationRailInterface,
  navigationRailStyle,
} from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import {
  createNavigationRailWidthController,
  getNavigationRailRestStyle,
  type NavigationRailWidthController,
} from '@udixio/core/dom';
import {
  NavigationRailItem,
  type NavigationRailItemSelectedEvent,
  type ReactNavigationRailItemProps,
} from './NavigationRailItem';
import { NavigationRailSection } from './NavigationRailSection';
import { Fab, type ReactFabProps } from './Fab';
import { useLocale } from '../locale';
import { createUseStyle } from '../utils/create-use-style';
import { isElementOf } from '../utils/element-type';
import { useControllableState } from '../utils/use-controllable-state';
import { iClose } from '@udixio/icons-rounded-400/close';
import { iMenu } from '@udixio/icons-rounded-400/menu';
import { IconButton } from './IconButton';

export type ReactNavigationRailProps = ReactProps<NavigationRailInterface> & {
  children?: ReactNode;
  /** Content pinned below the item list (e.g. an account or sign-out action). */
  footer?: ReactNode;
  setSelectedItem?: Dispatch<SetStateAction<number | null>>;
  onItemSelected?: (args: NavigationRailItemSelectedEvent) => void;
};

export const useNavigationRailStyle = createUseStyle(navigationRailStyle);

/**
 * Navigation rails let people switch between UI views on mid-sized devices
 * @status beta
 * @category Navigation
 * @devx
 * - Treats `NavigationRailItem`, `NavigationRailSection`, and `Fab` specially.
 * - Selection is index-based; provide `selectedItem` for controlled usage.
 * - `footer` pins arbitrary content (e.g. a sign-out button) below the items,
 *   without needing to wrap the rail in a custom layout.
 * @a11y
 * - The menu toggle button exposes its open/closed label via `menu.opened`/
 *   `menu.closed`, and `aria-expanded`.
 * - Renders a `nav` landmark: name it with `aria-label` or `aria-labelledby`
 *   when the page has several. Every destination is a tab stop.
 */
export const NavigationRail = ({
  variant = 'standard',
  onItemSelected,
  children,
  footer,
  className,
  selectedItem: externalSelectedItem,
  extended,
  defaultExtended,
  alignment = 'top',
  menu: menuProp,
  style,
  onExtendedChange,
  motion,
  setSelectedItem: externalSetSelectedItem,
  ref: externalRef,
  ...restProps
}: ReactNavigationRailProps) => {
  const { navigationRail: messages } = useLocale().messages;
  const menu = menuProp ?? {
    closed: { icon: iMenu, label: messages.openMenu },
    opened: { icon: iClose, label: messages.closeMenu },
  };
  const [internalSelectedItem, internalSetSelectedItem] = useState<
    number | null
  >(null);

  const [isExtended, setIsExtended] = useControllableState({
    value: extended,
    defaultValue: defaultExtended ?? false,
    onChange: onExtendedChange,
    componentName: 'NavigationRail',
    stateName: 'extended',
  });

  let selectedIndex: number | null;
  if (externalSelectedItem == 0 || externalSelectedItem != undefined) {
    selectedIndex = externalSelectedItem;
  } else {
    selectedIndex = internalSelectedItem;
  }

  const setSelectedItem = externalSetSelectedItem || internalSetSelectedItem;

  const ref = useRef<HTMLElement | null>(null);
  useImperativeHandle(externalRef, () => ref.current as HTMLElement, []);
  const widthController = useRef<NavigationRailWidthController | null>(null);
  // The rest bounds are rendered once, for the first paint: the width controller owns them from then on.
  const [restBounds] = useState(() => getNavigationRailRestStyle(isExtended));

  useEffect(() => {
    if (!ref.current) return;
    const controller = createNavigationRailWidthController({
      rail: ref.current,
      extended: isExtended,
      timing: motion?.timing,
    });
    widthController.current = controller;
    return () => {
      controller.destroy();
      widthController.current = null;
    };
    // Connects once; later changes of `isExtended` animate through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    widthController.current?.setExtended(isExtended);
  }, [isExtended]);

  const handleOnItemSelected = (args: NavigationRailItemSelectedEvent) => {
    onItemSelected?.(args);
  };

  function flattenChildren(children: ReactNode): ReactNode[] {
    const flatChildren: ReactNode[] = [];
    Children.forEach(children, (child) => {
      if (
        isValidElement<{ children?: ReactNode }>(child) &&
        child.type === Fragment
      ) {
        flatChildren.push(...flattenChildren(child.props.children));
      } else {
        flatChildren.push(child);
      }
    });
    return flatChildren;
  }

  const childrenArray = flattenChildren(children);

  const fab = childrenArray.filter((child) => isElementOf(child, Fab));

  const styles = useNavigationRailStyle({
    variant,
    selectedItem: externalSelectedItem,
    extended,
    defaultExtended,
    onExtendedChange,
    alignment,
    menu,
    motion,
    isExtended,
    selectedIndex,
    className,
  });
  const extendedOnly = useRef(false);
  extendedOnly.current = false;

  return (
    <nav
      {...restProps}
      style={{ ...restBounds, ...style }}
      ref={ref}
      className={styles.navigationRail}
    >
      <div className={styles.header}>
        <IconButton
          onClick={() => setIsExtended(getNextNavigationRailExtended(isExtended))}
          label={isExtended ? menu?.opened.label : menu?.closed.label}
          className={styles.menuIcon}
          aria-expanded={isExtended}
          icon={!isExtended ? menu?.closed.icon : menu.opened.icon}
        />
        {fab.length > 0 &&
          cloneElement(fab[0] as ReactElement<ReactFabProps>, {
            extended: isExtended,
            className: '!shadow-none mx-5 ' + (fab[0] as any).props.className,
          })}
      </div>

      <div className={styles.segments}>
        {(() => {
          let itemIndex = 0;
          return childrenArray.map((child, arrIndex) => {
            if (isElementOf(child, NavigationRailItem)) {
              return cloneElement(
                child as ReactElement<ReactNavigationRailItemProps>,
                {
                  // The React key must be unique among ALL children of
                  // segments (items + sections): arrIndex always is, whereas
                  // itemIndex (a counter dedicated to items only) can collide
                  // with the arrIndex of a section placed earlier, causing an
                  // incorrect reconciliation (e.g. a NavigationRailSection's
                  // text duplicated after a click).
                  key: arrIndex,
                  index: itemIndex++, // Use and increment the dedicated counter
                  variant: isExtended ? 'horizontal' : 'vertical',
                  selectedItem: selectedIndex,
                  setSelectedItem: setSelectedItem,
                  onItemSelected: handleOnItemSelected,
                  motion,
                  extendedOnly: extendedOnly.current,
                  isExtended,
                },
              );
            }
            if (isElementOf(child, Fab)) {
              return null;
            }
            if (isElementOf(child, NavigationRailSection)) {
              extendedOnly.current = true;
              return cloneElement(
                child as ReactElement<{ label: string; isExtended: boolean }>,
                { key: arrIndex, isExtended },
              );
            }
            return child;
          });
        })()}
      </div>
      <div className={styles.footer}>{footer}</div>
    </nav>
  );
};
