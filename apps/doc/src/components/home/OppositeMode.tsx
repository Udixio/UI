import type { HTMLAttributes, ReactNode } from 'react';
import { useStore } from '@nanostores/react';
import { themeConfigStore } from '@/stores/themeConfigStore';

export type OppositeModeProps = HTMLAttributes<HTMLDivElement> & {
  children?: ReactNode;
};

/** Its content in the mode the site is not in. A picture of what is under it: it takes no pointer and no focus. */
export function OppositeMode({
  children,
  className = '',
  ...attributes
}: OppositeModeProps) {
  const { isDark = true } = useStore(themeConfigStore, { ssr: 'initial' });
  return (
    <div
      {...attributes}
      className={`${isDark ? 'light' : 'dark'} ${className}`}
      aria-hidden="true"
      inert
    >
      {children}
    </div>
  );
}
