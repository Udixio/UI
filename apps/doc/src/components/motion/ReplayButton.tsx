/**
 * The Replay button of a stage (`MotionStage.astro`, with its `replay` prop): a Udixio Button. Its `data-motion-replay` hook
 * reaches the listener of the scene on the stage, which replays the scene. A figure that is not a stage gives its own `onClick`.
 */
import { Button } from '@udixio/ui-react';

export interface ReplayButtonProps {
  /** Replays the figure's motion, when the button is not a stage's. */
  onClick?: () => void;
}

export function ReplayButton({ onClick }: ReplayButtonProps) {
  return (
    <Button size="small" label="Replay" data-motion-replay onClick={onClick} />
  );
}
