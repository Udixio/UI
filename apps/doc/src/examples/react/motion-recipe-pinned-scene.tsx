import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

// The pieces, in the order they arrive: each moves in over 360 px of scroll, starting 240 px after the one before it.
const PIECES = [
  'Chapter one: the idea',
  'Chapter two: the build',
  'Chapter three: the launch',
];
const STEP = 240;
const SPAN = 360;

type Scene = { top: number; root: HTMLElement };

// A pinned scene: the stage stays on screen while the page scrolls past its tall frame, and each piece moves in on its own range.
export function MotionRecipePinnedSceneReact() {
  const frame = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);

  // The ranges count from the top of the document, so the frame is measured once it is on the page.
  useLayoutEffect(() => {
    if (frame.current === null) return;
    setScene({
      top: frame.current.getBoundingClientRect().top + window.scrollY,
      root: document.documentElement,
    });
  }, []);

  const pieces = useMemo(
    () =>
      scene &&
      PIECES.map((text, index) => {
        const start = scene.top + index * STEP;
        return {
          text,
          scroll: {
            motion: 'rise',
            track: 'container' as const,
            container: scene.root,
            range: [`${start}px`, `${start + SPAN}px`] as [string, string],
          },
        };
      }),
    [scene],
  );

  return (
    <div
      ref={frame}
      data-markdown-ignore
      className="relative h-full w-full max-w-md"
    >
      <div className="sticky top-0 flex h-svh flex-col items-center justify-center gap-4 overflow-clip">
        {pieces?.map(({ text, scroll }) => (
          <Motion
            key={text}
            as="p"
            scroll={scroll}
            className="rounded-3xl bg-tertiary-container px-5 py-4 text-title-small text-on-tertiary-container"
          >
            {text}
          </Motion>
        ))}
      </div>
    </div>
  );
}
