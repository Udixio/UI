/**
 * The "Per breakpoint" scene: Replay plays the in-view motion of each card again, now, at the breakpoint the window has now, through
 * the attachment's replay of its `in-view` trigger. The motion that the second card names from `md` up, `fade-on-view`, is defined by
 * the page itself (per-breakpoint.astro), so that it exists before any card can play. Markup: `Scopes.astro`; controls:
 * `ScopesControls.tsx` (a Udixio Button, which keeps no state). The hero of /motion/per-breakpoint.
 */
import { attachmentsOf } from '@udixio/motion';

export function mount(root: HTMLElement): () => void {
  const cards = [
    ...root.querySelectorAll<HTMLElement>(
      '[data-scopes-scene] > [data-motion-in-view]',
    ),
  ];
  if (cards.length === 0) return () => {};

  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-scopes-replay]')) {
      for (const card of cards) {
        for (const attachment of attachmentsOf(card))
          attachment.play({ trigger: 'in-view' });
      }
    }
  };
  root.addEventListener('click', onClick);

  return () => root.removeEventListener('click', onClick);
}
