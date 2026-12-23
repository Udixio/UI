import type { JSX } from 'react/jsx-runtime';
import type { RefObject } from 'react';
import type {
  ComponentClassName,
  ComponentInterface,
  HTMLElements,
} from '@udixio/core';

/**
 * The props of a React component built on a core contract: the intrinsic props of its root element, its class name
 * callbacks, a ref to the root and the contract's own props.
 */
export type ReactProps<T extends ComponentInterface> = Omit<
  JSX.IntrinsicElements[T['type']],
  keyof T['props'] | 'className' | 'children'
> &
  ComponentClassName<T> & {
    ref?: RefObject<HTMLElements[T['type']] | null>;
  } & T['props'];
