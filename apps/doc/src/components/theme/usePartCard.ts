import {
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { TOOLTIP_LONG_PRESS_DELAY } from '@udixio/core';
import { placeByPointer } from '@/lib/pointer-card.ts';
import { PART_ATTRIBUTE } from '@/lib/theme-keys.ts';
import { useThemeKeys } from './useThemeKeys.ts';

/** Marks the part the card speaks of: `PART_OUTLINE_CLASSES` outline it. */
const NAMED_ATTRIBUTE = 'data-named';
export const PART_OUTLINE_CLASSES =
  'data-named:outline-2 data-named:outline-offset-3 data-named:outline-on-surface/60';

const partAt = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>(`[${PART_ATTRIBUTE}]`)
    : null;

/** Adds the card to what a screen reader says of `element`, and returns how to take it back. */
const describe = (element: Element, cardId: string) => {
  const given = element.getAttribute('aria-describedby');
  element.setAttribute(
    'aria-describedby',
    given ? `${given} ${cardId}` : cardId,
  );
  return () => {
    if (given) element.setAttribute('aria-describedby', given);
    else element.removeAttribute('aria-describedby');
  };
};

/** Whether the visitor moves with the keyboard: a field focused by a click is one they are trying, not asking about. */
const useKeyboardUse = () => {
  const usesKeyboard = useRef(false);
  useEffect(() => {
    const onKeyDown = () => {
      usesKeyboard.current = true;
    };
    const onPointerDown = () => {
      usesKeyboard.current = false;
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);
  return usesKeyboard;
};

/**
 * The one card of a preview. It follows the mouse and speaks of the part under it. The keyboard and the finger have no arrow to
 * follow: the card then stays beside the part that has the focus, or that is held.
 */
export const usePartCard = (cardId: string, roles: readonly string[]) => {
  const [isOpen, setIsOpen] = useState(false);
  const [followsMouse, setFollowsMouse] = useState(true);
  const { read, readPart } = useThemeKeys(roles, isOpen);
  const part = read?.part ?? null;

  const usesKeyboard = useKeyboardUse();
  const pointer = useRef({ x: 0, y: 0, isTouch: false });
  const pointedPart = useRef<HTMLElement | null>(null);
  /** The mouse came in, but not on a part yet. */
  const isAwaitingPart = useRef(false);
  const touchedAt = useRef<number | null>(null);
  const undescribe = useRef<(() => void) | null>(null);

  const place = useCallback(() => {
    const card = document.getElementById(cardId);
    if (!card) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const { x, y } = placeByPointer(
      pointer.current,
      // The height it will have: it is still growing while it opens.
      { width: card.offsetWidth, height: card.scrollHeight },
      { width: clientWidth, height: clientHeight },
    );
    card.style.translate = `${x}px ${y}px`;
  }, [cardId]);

  useLayoutEffect(() => {
    if (followsMouse) place();
    else document.getElementById(cardId)?.style.removeProperty('translate');
  }, [cardId, followsMouse, isOpen, place, read]);

  useEffect(() => {
    if (!isOpen || !part) return undefined;
    part.setAttribute(NAMED_ATTRIBUTE, '');
    return () => part.removeAttribute(NAMED_ATTRIBUTE);
  }, [isOpen, part]);

  /** Speaks of the part under the pointer. */
  const showPointed = () => {
    isAwaitingPart.current = !pointedPart.current;
    if (!pointedPart.current) return;
    if (pointedPart.current !== part || !isOpen) readPart(pointedPart.current);
    setFollowsMouse(!pointer.current.isTouch);
    setIsOpen(true);
  };

  const followMouse = (
    x: number,
    y: number,
    target: EventTarget | null,
    isDragging: boolean,
  ) => {
    pointer.current = { x, y, isTouch: false };
    // Between two parts, or during a drag that leaves its part, the card keeps speaking of the last one.
    if (!isDragging || !pointedPart.current)
      pointedPart.current = partAt(target) ?? pointedPart.current;
    if (!isOpen && !isAwaitingPart.current) return;
    showPointed();
    place();
  };

  useEffect(() => {
    if (!isOpen || !followsMouse) return undefined;
    // The page moves under a mouse that does not: another part may be there now.
    const onScroll = () => {
      const { x, y } = pointer.current;
      const next = partAt(document.elementFromPoint(x, y));
      if (!next || next === part) return;
      pointedPart.current = next;
      readPart(next);
    };
    window.addEventListener('scroll', onScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      window.removeEventListener('scroll', onScroll, { capture: true });
  }, [isOpen, followsMouse, part, readPart]);

  return {
    read,
    isOpen,
    followsMouse,
    /** What the tooltip asks for: it knows when a mouse stays, when a finger holds, and Escape. */
    onOpenChange: (next: boolean) => {
      if (next) return showPointed();
      isAwaitingPart.current = false;
      return setIsOpen(false);
    },
    previewHandlers: {
      onPointerMove: (event: PointerEvent) => {
        const { clientX, clientY, pointerType, target, buttons } = event;
        if (pointerType === 'touch') return;
        // A scroll moves the page under the mouse, not the mouse: it does not take the card from the keyboard.
        const isStill =
          pointer.current.x === clientX && pointer.current.y === clientY;
        if (isStill && !followsMouse) return;
        followMouse(clientX, clientY, target, buttons !== 0);
      },
      onPointerLeave: () => {
        isAwaitingPart.current = false;
        pointedPart.current = null;
      },
      onPointerDownCapture: (event: PointerEvent) => {
        const isTouch = event.pointerType === 'touch';
        pointer.current.isTouch = isTouch;
        touchedAt.current = isTouch ? event.timeStamp : null;
        if (isTouch) pointedPart.current = partAt(event.target);
      },
      /** Holding a part asks what it is: the release must not use it too. */
      onClickCapture: (event: MouseEvent) => {
        const start = touchedAt.current;
        touchedAt.current = null;
        if (
          start === null ||
          usesKeyboard.current ||
          event.timeStamp - start < TOOLTIP_LONG_PRESS_DELAY
        )
          return;
        event.preventDefault();
        event.stopPropagation();
      },
      onFocus: ({ target }: FocusEvent) => {
        const focused = partAt(target);
        if (!usesKeyboard.current || !focused) return;
        undescribe.current = describe(target, cardId);
        readPart(focused);
        setFollowsMouse(false);
        setIsOpen(true);
      },
      onBlur: () => {
        undescribe.current?.();
        undescribe.current = null;
        if (!followsMouse) setIsOpen(false);
      },
    },
  };
};
