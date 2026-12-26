'use client';

import { useContext } from 'react';
import {
  type DividerInterface,
  dividerStyle,
  getDividerSemantics,
} from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import { createUseStyle } from '../utils/create-use-style';
import { MenuContext } from './menu-context';

export type ReactDividerProps = ReactProps<DividerInterface>;

export const useDividerStyle = createUseStyle(dividerStyle);

/**
 * Dividers are thin lines that group content in lists or other containers
 * @status beta
 * @category Layout
 * @devx
 * - Renders a semantic `<hr>`; use `orientation` for vertical dividers.
 * @a11y
 * - Renders a native `<hr>`, exposing the implicit `separator` role without extra ARIA.
 * - Among the options of a `Menu` with `purpose="selection"`, it is presentational: a `listbox` holds only options and groups.
 * - Sets `aria-orientation="vertical"` when `orientation="vertical"`, since the implicit default for `separator` is horizontal.
 * @limitations
 * - Purely decorative; there is no `decorative`/`aria-hidden` escape hatch, so every divider outside a selection menu is announced as a separator to assistive technology.
 */
export const Divider = ({
  orientation = 'horizontal',
  className,
  ...restProps
}: ReactDividerProps) => {
  const { role, ariaOrientation } = getDividerSemantics({
    orientation,
    menuPurpose: useContext(MenuContext)?.purpose,
  });
  const styles = useDividerStyle({ orientation, className });

  return (
    <hr
      className={styles.divider}
      role={role}
      aria-orientation={ariaOrientation}
      {...restProps}
    />
  );
};
