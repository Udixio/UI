import { type ReactNode, useId, useState } from 'react';
import { Button, Card } from '@udixio/ui-react';
import { Collapsible, RotatingChevron } from './Collapsible';

/**
 * One part of the theme: its name and its value now, always in view, and its controls once opened. The controls of several parts can
 * be open together, so that opening one never moves another away.
 */
export const ThemeSetting = ({
  title,
  description,
  value,
  initiallyOpen = false,
  onReset,
  children,
}: {
  title: string;
  description: string;
  /** What the setting is now, drawn or written. */
  value: ReactNode;
  initiallyOpen?: boolean;
  /** Given when the setting is changed. */
  onReset?: () => void;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(initiallyOpen);
  const contentId = useId();
  return (
    <section className="rounded-3xl bg-surface-container-low">
      <h2>
        <Card
          interactive
          variant="filled"
          aria-expanded={open}
          aria-controls={open ? contentId : undefined}
          onClick={() => setOpen(!open)}
          className="flex min-h-16 items-center gap-3 rounded-3xl bg-transparent py-2 ps-4 pe-2"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-title-medium text-on-surface">
              {title}
            </span>
            <span className="block text-body-small text-on-surface-variant">
              {description}
            </span>
          </span>
          {value}
          <RotatingChevron open={open} />
        </Card>
      </h2>
      <Collapsible open={open}>
        <div id={contentId} className="grid gap-4 px-4 pt-3 pb-4">
          {children}
          {onReset && (
            <Button
              variant="text"
              size="small"
              label={`Reset ${title.toLowerCase()}`}
              className="justify-self-end"
              onClick={onReset}
            />
          )}
        </div>
      </Collapsible>
    </section>
  );
};
