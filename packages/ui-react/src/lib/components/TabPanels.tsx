'use client';

import React, {
  type ReactNode,
  useContext,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import { type TabPanelsInterface, tabPanelsStyle } from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import { createTabPanelsController } from '@udixio/core/dom';
import { createUseStyle } from '../utils/create-use-style';
import { isElementOf } from '../utils/element-type';
import { TabGroupContext } from './TabGroupContext';
import { TabPanel, type ReactTabPanelProps } from './TabPanel';

export type ReactTabPanelsProps = ReactProps<TabPanelsInterface> & {
  children?: ReactNode;
};

export const useTabPanelsStyle = createUseStyle(tabPanelsStyle);

/**
 * TabPanels renders every panel of the group and shows the selected one. When
 * the selection moves, the outgoing panel slides out, then the incoming one
 * slides in from the side it comes from. The motion is driven by a shared
 * `@udixio/core/dom` controller on `@udixio/motion`, the same one the Angular
 * and Svelte adapters use.
 * @status beta
 * @parent Tabs
 * @category Navigation
 * @devx
 * - Requires a `TabGroup` ancestor; otherwise it renders nothing (and warns).
 * - Every panel stays in the DOM, hidden while inactive, so its content is in the server HTML. A `lazy` panel renders only while it is selected or leaving.
 * @a11y
 * - Renders a plain wrapper `div`; the `tabpanel` role and its `id`/
 *   `aria-labelledby` pair live on the connected `TabPanel`.
 * @limitations
 * - An inactive panel that is not `lazy` keeps its state, but it is not rendered to the reader while hidden.
 */
export const TabPanels = ({ children, className }: ReactTabPanelsProps) => {
  const context = useContext(TabGroupContext);
  const selectedTab = context?.selectedTab ?? null;
  const tabsId = context?.tabsId;

  const panelChildren = React.Children.toArray(children).filter((child) =>
    isElementOf(child, TabPanel),
  ) as React.ReactElement<ReactTabPanelProps>[];

  const styles = useTabPanelsStyle({ className });

  // The controller bumps this whenever the presence of a panel changes.
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const [panels] = useState(() =>
    createTabPanelsController({
      selectedIndex: selectedTab,
      onChange: rerender,
    }),
  );

  const panelRefs = useRef<Array<(element: HTMLElement | null) => void>>([]);
  const panelRef = (index: number) => {
    let ref = panelRefs.current[index];
    if (!ref) {
      ref = (element) => panels.attach(index, element);
      panelRefs.current[index] = ref;
    }
    return ref;
  };

  // The selection moves the panels: the outgoing one leaves, then the incoming one enters.
  useLayoutEffect(() => {
    panels.select(selectedTab);
  }, [panels, selectedTab]);

  // After every commit, once the panels show their new presence: releases a finished exit and starts a pending enter.
  useLayoutEffect(() => {
    panels.flush();
  });

  useLayoutEffect(() => () => panels.destroy(), [panels]);

  if (!context) {
    console.warn('TabPanels must be used within a TabGroup');
    return null;
  }

  return (
    <div className={styles.tabPanels}>
      {panelChildren.map((panel, index) => {
        const presence = panels.presence(index);
        if (panel.props.lazy && presence === 'hidden') return null;
        return React.cloneElement(panel, {
          index,
          tabsId,
          hidden: presence === 'hidden',
          inert: presence === 'leaving',
          ref: panelRef(index),
        });
      })}
    </div>
  );
};
