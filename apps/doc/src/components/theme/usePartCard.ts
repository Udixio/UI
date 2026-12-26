import {
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { TOOLTIP_LONG_PRESS_DELAY } from '@udixio/core';
import { placeByPointer } from '@/lib/pointer-card.ts';
import { PART_ATTRIBUTE } from '@/lib/theme-keys.ts';
import { useThemeSpot } from './useThemeSpot.ts';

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
 * The one card of a preview. It follows the mouse and speaks of the colour and of the part under it. The keyboard and the finger have no arrow to
 * follow: the card then stays beside the part that has the focus, or that is held.
 */
export const usePartCard = (
  cardId: string,
  previewRef: RefObject<HTMLElement | null>,
  roles: readonly string[],
) => {
  const [isOpen, setIsOpen] = useState(false);
  const [followsMouse, setFollowsMouse] = useState(true);
  const { spot, look } = useThemeSpot(previewRef, roles, isOpen);
  const part = spot?.part ?? null;
  // Where there is no part, there is nothing to stay beside.
  const isByPointer = followsMouse || !part;

  const usesKeyboard = useKeyboardUse();
  const pointer = useRef({ x: 0, y: 0, isTouch: false });
  const pointedPart = useRef<HTMLElement | null>(null);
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
    if (isByPointer) place();
    else document.getElementById(cardId)?.style.removeProperty('translate');
  }, [cardId, isByPointer, isOpen, place, spot]);

  useEffect(() => {
    if (!isOpen || !part) return undefined;
    part.setAttribute(NAMED_ATTRIBUTE, '');
    return () => part.removeAttribute(NAMED_ATTRIBUTE);
  }, [isOpen, part]);

  /** Speaks of the place under the pointer. */
  const lookUnderPointer = () => look(pointedPart.current, pointer.current);

  useEffect(() => {
    if (!isOpen || !followsMouse) return undefined;
    // The page moves under a mouse that does not: another part may be there now.
    const onScroll = () => {
      const { x, y } = pointer.current;
      const target = document.elementFromPoint(x, y);
      if (!previewRef.current?.contains(target)) return;
      pointedPart.current = partAt(target);
      look(pointedPart.current, pointer.current);
    };
    window.addEventListener('scroll', onScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      window.removeEventListener('scroll', onScroll, { capture: true });
  }, [isOpen, followsMouse, look, previewRef]);

  return {
    spot,
    isOpen,
    isByPointer,
    /** What the tooltip asks for: it knows when a mouse stays, when a finger holds, and Escape. */
    onOpenChange: (next: boolean) => {
      if (next) {
        lookUnderPointer();
        setFollowsMouse(!pointer.current.isTouch);
      }
      setIsOpen(next);
    },
    previewHandlers: {
      onPointerMove: (event: PointerEvent) => {
        const { clientX, clientY, pointerType, target, buttons } = event;
        if (pointerType === 'touch') return;
        // A scroll moves the page under the mouse, not the mouse: it does not take the card from the keyboard.
        const isStill =
          pointer.current.x === clientX && pointer.current.y === clientY;
        if (isStill && !followsMouse) return;
        pointer.current = { x: clientX, y: clientY, isTouch: false };
        // A drag that leaves its part still uses it.
        if (buttons === 0 || !pointedPart.current)
          pointedPart.current = partAt(target);
        if (!isOpen) return;
        lookUnderPointer();
        setFollowsMouse(true);
        place();
      },
      onPointerDownCapture: (event: PointerEvent) => {
        const isTouch = event.pointerType === 'touch';
        pointer.current = { x: event.clientX, y: event.clientY, isTouch };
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
        look(focused, null);
        setFollowsMouse(false);
        setIsOpen(true);
      },
      onBlur: () => {
        // Only the keyboard opens the card on a focus: a finger that holds a part takes the focus elsewhere too.
        if (!undescribe.current) return;
        undescribe.current();
        undescribe.current = null;
        if (!followsMouse) setIsOpen(false);
      },
    },
  };
};
