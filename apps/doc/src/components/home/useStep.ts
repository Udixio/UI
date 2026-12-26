import { useEffect, useState, type RefObject } from 'react';

/**
 * The step that the reader has reached. The scroll only chooses it: what a step plays always goes to its end by itself. A step is
 * reached once its top passes the line, a share of the window counted from the top, and stays reached further down the page.
 */
export function useStep(
  story: RefObject<HTMLElement | null>,
  line = 0.86,
): number {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const steps = [
      ...(story.current?.querySelectorAll<HTMLElement>('[data-step]') ?? []),
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const index = steps.indexOf(target as HTMLElement);
          setStep((current) =>
            isIntersecting
              ? Math.max(current, index)
              : Math.min(current, Math.max(0, index - 1)),
          );
        }
      },
      { rootMargin: `99999px 0px -${Math.round((1 - line) * 100)}% 0px` },
    );
    steps.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [story, line]);

  return step;
}
