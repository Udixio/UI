import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';

export function MotionLayoutTriggerReact() {
  const [open, setOpen] = useState(false);

  return (
    <div
      data-motion-scope
      className="flex w-full max-w-88 flex-col items-start gap-3"
    >
      {/* The layout trigger: the card moves from its old box to its new one whenever its box changes. */}
      <Motion
        layout
        data-card="top"
        data-open={open || undefined}
        className="flex h-16 w-full items-center gap-3 rounded-2xl bg-surface-container-high px-4 data-[open]:h-40"
      >
        <span className="size-10 shrink-0 rounded-xl bg-tertiary-container" />
        <span className="flex min-w-0 flex-col">
          <span className="text-title-medium text-on-surface">Night drive</span>
          <span className="text-body-small text-on-surface-variant">
            Low tide
          </span>
        </span>
      </Motion>
      <Motion
        layout
        data-card="bottom"
        className="flex h-16 w-full items-center rounded-2xl bg-surface-container px-4 text-body-large text-on-surface"
      >
        Up next: Harbour
      </Motion>
      <Button
        size="small"
        label={open ? 'Close' : 'Expand'}
        onClick={() => setOpen((value) => !value)}
      />
    </div>
  );
}
