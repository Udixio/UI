import {
  isValidElement,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from 'react';

/** What `React.lazy` returns, and what a Server Component passes for the type of a client component. */
interface LazyType {
  readonly $$typeof: symbol;
  readonly _payload: unknown;
  readonly _init: (payload: unknown) => unknown;
}

const LAZY_TYPE = Symbol.for('react.lazy');

const isLazyType = (type: unknown): type is LazyType =>
  typeof type === 'object' &&
  type !== null &&
  (type as Partial<LazyType>).$$typeof === LAZY_TYPE;

/**
 * The component behind an element type. An element written in a Server Component reaches a client component with a lazy
 * type, not with the component itself. While the module of the component is loading, this suspends the render, as rendering
 * the element would.
 */
export function resolveElementType(type: unknown): unknown {
  return isLazyType(type) ? type._init(type._payload) : type;
}

/**
 * Whether a child is an element of a component, for a parent that treats some of its children apart (the `Tab`s of `Tabs`).
 * It holds for children written in a Server Component too, where `child.type === Component` does not.
 */
export function isElementOf<P = unknown>(
  child: ReactNode,
  component: ElementType,
): child is ReactElement<P> {
  return isValidElement(child) && resolveElementType(child.type) === component;
}
