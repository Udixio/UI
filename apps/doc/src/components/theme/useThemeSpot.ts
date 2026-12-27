import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  type Box,
  boxOf,
  groundOfPart,
  markAt,
  type Point,
} from '@/lib/theme-marks.ts';

/** Names a component of a preview. */
export const PART_ATTRIBUTE = 'data-preview-part';

export const partAt = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>(`[${PART_ATTRIBUTE}]`)
    : null;

/** Waits for the running transitions of a part: until they end, its colours are none of the theme's. */
const transitionsEnd = (part: Element) =>
  Promise.allSettled(
    part
      .getAnimations({ subtree: true })
      .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
      .map(({ finished }) => finished),
  );

/** A place of a preview, as the theme names it. */
export interface ThemeSpot {
  /** The part that is there, if any. */
  part: HTMLElement | null;
  /** The part the place is named after: the one that holds all the others there. */
  component: HTMLElement | null;
  role: string | null;
  /** The style of the text that is there. */
  textStyle?: string;
  /** Around the text, or around the component. */
  frame: Box | null;
}

const isSameSpot = (one: ThemeSpot, other: ThemeSpot) =>
  one.part === other.part &&
  one.component === other.component &&
  one.role === other.role &&
  one.textStyle === other.textStyle &&
  JSON.stringify(one.frame) === JSON.stringify(other.frame);

/** The part that holds a part and all those around it. */
const outermostPartOf = (part: HTMLElement | null) => {
  let outermost = part;
  for (let around = part; around; around = partAt(around.parentElement))
    outermost = around;
  return outermost;
};

/** The same box, from the corner of the preview: it stays in place when the page scrolls. */
const inPreview = (preview: HTMLElement, box: Box): Box => {
  const { left, top } = preview.getBoundingClientRect();
  return {
    ...box,
    left: box.left - left - preview.clientLeft,
    top: box.top - top - preview.clientTop,
  };
};

/**
 * Reads a preview in one place: `look` goes to a point, or to the ground of a part when it gets no point. While `isShown`, the
 * changes of the part that is there are followed.
 */
export const useThemeSpot = (
  previewRef: RefObject<HTMLElement | null>,
  roles: readonly string[],
  isShown: boolean,
) => {
  const [spot, setSpot] = useState<ThemeSpot | null>(null);
  const part = spot?.part ?? null;
  const last = useRef<{ part: HTMLElement | null; point: Point | null }>({
    part: null,
    point: null,
  });

  const look = useCallback(
    (nextPart: HTMLElement | null, point: Point | null) => {
      const preview = previewRef.current;
      if (!preview) return;
      last.current = { part: nextPart, point };
      const mark = point
        ? markAt(preview, point, roles)
        : nextPart && groundOfPart(preview, nextPart, roles);
      // The keyboard is on one control: it asks about that one, and has its own ring around it.
      const component = point ? outermostPartOf(nextPart) : nextPart;
      const box = mark?.text?.box ?? (component && boxOf(component));
      setSpot((current) => {
        const next: ThemeSpot = {
          part: nextPart,
          component,
          // What changes colour is on its way from one role to another: the last one stays until it is there.
          role: mark?.role ?? current?.role ?? null,
          textStyle: mark?.text?.style,
          frame: point && box && inPreview(preview, box),
        };
        return current && isSameSpot(current, next) ? current : next;
      });
    },
    [previewRef, roles],
  );

  useEffect(() => {
    if (!part || !isShown) return undefined;

    let frame = 0;
    const lookAfterwards = async () => {
      await transitionsEnd(part);
      // The pointer may have left for another part in the meantime.
      if (frame && last.current.part === part) look(part, last.current.point);
    };
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => void lookAfterwards());
    };
    const observer = new MutationObserver(follow);
    observer.observe(part, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    // A native checkbox changes state without a change of the tree.
    part.addEventListener('change', follow);
    follow();

    return () => {
      observer.disconnect();
      part.removeEventListener('change', follow);
      cancelAnimationFrame(frame);
      frame = 0;
    };
  }, [part, isShown, look]);

  return { spot, look };
};
