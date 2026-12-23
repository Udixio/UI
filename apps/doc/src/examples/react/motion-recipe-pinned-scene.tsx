import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

// The pieces, in the order they arrive. The pin lasts the frame's height less the stage's (its travel): each piece moves in over a third of it.
const PIECES = [
  'Chapter one: the idea',
  'Chapter two: the build',
  'Chapter three: the launch',
];

type Scene = { top: number; travel: number; root: HTMLElement };

// A pinned scene: the stage stays on screen while the page scrolls past its tall frame, and each piece moves in on its own range.
export function MotionRecipePinnedSceneReact() {
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);

  // The ranges are px numbers counted from the top of the document, so they are measured again when the frame or the stage
  // changes size, or the document does (a resize, or the text above the frame wrapping differently).
  useLayoutEffect(() => {
    const frameElement = frame.current;
    const stageElement = stage.current;
    if (frameElement === null || stageElement === null) return;
    const measure = () => {
      const box = frameElement.getBoundingClientRect();
      setScene({
        top: box.top + window.scrollY,
        travel: box.height - stageElement.getBoundingClientRect().height,
        root: document.documentElement,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frameElement);
    observer.observe(stageElement);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  }, []);

  const pieces = useMemo(
    () =>
      scene &&
      PIECES.map((text, index) => {
        const step = scene.travel / PIECES.length;
        const start = scene.top + index * step;
        return {
          text,
          scroll: {
            motion: 'rise',
            track: 'container' as const,
            container: scene.root,
            range: [`${start}px`, `${start + step}px`] as [string, string],
          },
        };
      }),
    [scene],
  );

  return (
    <div ref={frame} className="relative h-full w-full max-w-md">
      <div
        ref={stage}
        className="sticky top-0 flex h-svh flex-col items-center justify-center gap-4 overflow-clip"
      >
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
