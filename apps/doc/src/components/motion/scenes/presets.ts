/**
 * The presets wall: pressing a tile replays its preset through the trigger it is written for. A presence tile exits and
 * enters again, its elements together, so that a trace draws again; a change tile plays its motion again with
 * `play({ trigger: 'change' })`. The parallax moves as its own container scrolls, and the three loops run by themselves.
 * The readout names the attribute of the preset pressed last. Markup: `Presets.astro`.
 */
import { attachmentsOf } from '@udixio/motion';

/** The attachments of the presence elements of a tile. */
function presenceAttachments(tile: HTMLElement) {
  return [
    ...tile.querySelectorAll<HTMLElement>('[data-motion-presence]'),
  ].flatMap((element) => [...attachmentsOf(element)]);
}

export function mount(root: HTMLElement): () => void {
  const readout = root.querySelector<HTMLElement>('[data-presets-readout]');

  // The exits of every element of the tile start together, then their entries, in one task.
  const replayPresence = async (tile: HTMLElement) => {
    const attachments = presenceAttachments(tile);
    await Promise.all(
      attachments.map((attachment) => attachment.setPresent(false)),
    );
    for (const attachment of attachments) void attachment.setPresent(true);
  };

  // The change tile plays its motion again, now, through the trigger's own replay.
  const replayChange = (tile: HTMLElement) => {
    for (const element of tile.querySelectorAll<HTMLElement>(
      '[data-motion-change]',
    )) {
      for (const attachment of attachmentsOf(element)) {
        void attachment.play({ trigger: 'change' });
      }
    }
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const tile = target.closest<HTMLElement>('[data-preset-tile]');
    if (!tile) return;
    const name = tile.dataset.presetTile ?? '';
    const trigger = tile.dataset.trigger;
    if (readout) readout.textContent = `data-motion-${trigger}="${name}"`;
    switch (trigger) {
      case 'presence':
        void replayPresence(tile);
        break;
      case 'change':
        replayChange(tile);
        break;
    }
  };
  root.addEventListener('click', onClick);

  return () => {
    root.removeEventListener('click', onClick);
  };
}
