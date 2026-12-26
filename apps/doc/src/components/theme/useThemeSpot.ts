import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  groundAt,
  groundOfPart,
  type Point,
  rolesOfPart,
} from '@/lib/theme-keys.ts';

/** Waits for the running transitions of a part: until they end, its colours are none of the theme's. */
const settled = (part: Element) =>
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
  /** The role of the ground that is there. */
  ground: string | null;
  /** The other roles of the part. */
  others: string[];
}

const isSameSpot = (one: ThemeSpot | null, other: ThemeSpot) =>
  one?.part === other.part &&
  one.ground === other.ground &&
  one.others.join() === other.others.join();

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
      const ground = point
        ? groundAt(preview, point, roles)
        : nextPart && groundOfPart(preview, nextPart, roles);
      const partRoles = nextPart ? rolesOfPart(preview, nextPart, roles) : [];
      setSpot((current) => {
        const next: ThemeSpot = {
          part: nextPart,
          // A ground that changes colour is on its way from one role to another: the last one stays until it is there.
          ground: ground ?? current?.ground ?? null,
          others: [],
        };
        next.others = partRoles.filter((role) => role !== next.ground);
        return isSameSpot(current, next) ? current : next;
      });
    },
    [previewRef, roles],
  );

  useEffect(() => {
    if (!part || !isShown) return undefined;

    let frame = 0;
    const lookOnceSettled = async () => {
      await settled(part);
      // The pointer may have left for another part in the meantime.
      if (frame && last.current.part === part) look(part, last.current.point);
    };
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => void lookOnceSettled());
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
