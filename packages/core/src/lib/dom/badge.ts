import {
  attach,
  seekToEnd,
  type Attachment,
  type MotionSpec,
} from '@udixio/motion';
import { motionPolicy } from '@udixio/motion/policy';
import type { BadgeMotion } from '../interfaces/badge.interface.js';
import { resolveBoxElement } from './anchor-positioner.js';

export interface BadgeAnchorOptions {
  /**
   * The element the badge marks. May host itself with `display: contents`;
   * the badge is placed inside the first element that generates a box.
   */
  host: HTMLElement;
  /** The badge element, already built by the adapter. */
  badge: HTMLElement;
  /**
   * The resolved `container` classes, read on every `update()` and kept in
   * sync on the box: the caller's `container` overrides land on the element
   * the badge marks, since that element is the container in this shape.
   */
  className?: () => string;
}

export interface BadgeAnchorController {
  /** The box-generating element the badge is currently placed inside. */
  readonly anchor: HTMLElement;
  /**
   * Puts the badge back when the anchor re-rendered its own content, or when
   * the host now resolves to a different box than the one first attached to.
   * Cheap when nothing changed; adapters call it after every render.
   */
  update(): void;
  destroy(): void;
}

/**
 * Attaches a badge to an element the consumer owns, the way Angular Material's
 * `matBadge` does: the badge is appended into the host's box and the box
 * becomes its containing block. The shared `badge` style then positions it
 * against that box's top trailing corner, so the offsets Material specifies
 * hold whether the adapter wraps the icon (React) or marks it in place
 * (Angular).
 *
 * The box is made `position: relative` only when it is static, and only that
 * change is undone on destroy; a box the consumer already positioned is left
 * alone.
 */
export function createBadgeAnchorController({
  host,
  badge,
  className = () => '',
}: BadgeAnchorOptions): BadgeAnchorController {
  let anchor: HTMLElement | undefined;
  let positionedByUs = false;
  let appliedClasses: string[] = [];

  function syncClasses(): void {
    const next = className().split(/\s+/).filter(Boolean);
    const stale = appliedClasses.filter((token) => !next.includes(token));
    if (stale.length) anchor!.classList.remove(...stale);
    if (next.length) anchor!.classList.add(...next);
    appliedClasses = next;
  }

  function detach(): void {
    if (anchor) {
      if (positionedByUs) anchor.style.position = '';
      if (appliedClasses.length) anchor.classList.remove(...appliedClasses);
    }
    positionedByUs = false;
    appliedClasses = [];
    badge.remove();
    anchor = undefined;
  }

  function attach(): void {
    const next = resolveBoxElement(host);
    if (next !== anchor) {
      detach();
      anchor = next;
      // A DOM without layout (jsdom) reports no position at all; treat that
      // like the browser's `static`.
      const position = getComputedStyle(anchor).position;
      if (!position || position === 'static') {
        anchor.style.position = 'relative';
        positionedByUs = true;
      }
    }
    syncClasses();
    if (badge.parentElement !== anchor) anchor!.appendChild(badge);
  }

  attach();

  return {
    get anchor() {
      return anchor!;
    },
    update: attach,
    destroy: detach,
  };
}

/** The badge's show-hide motion: from nothing (faded, scaled to 0) to its full size. */
export const badgeVisibility: MotionSpec = {
  keyframes: [
    { opacity: 0, scale: 0 },
    { opacity: 1, scale: 1 },
  ],
};

export interface BadgeTransitionOptions {
  /** The badge element itself; the adapter owns rendering it. */
  element: HTMLElement;
  /** Timing of the show-hide motion; the default springs of an entry when omitted. */
  motion?: BadgeMotion;
  /** An extra reduced-motion switch, read at each change; the document policy always applies. */
  reducedMotion?: () => boolean;
}

export interface BadgeTransitionController {
  /** Shows or hides the badge; `instant` skips the animation (first paint). */
  setVisible(visible: boolean, instant?: boolean): void;
  destroy(): void;
}

/**
 * Connects the shared show-hide effect for a badge: it scales and fades in
 * from nothing when it appears and back to nothing when it goes, the way
 * Material's badges enter and exit. Once hidden the element is also
 * `visibility: hidden`, so a hidden badge is neither painted nor hit-tested;
 * reduced motion, from the document policy or the system preference, jumps
 * straight to either end state. Both React and Angular
 * connect this single controller through `@udixio/motion`.
 */
export function createBadgeTransitionController({
  element,
  motion: badgeMotion,
  reducedMotion = () => false,
}: BadgeTransitionOptions): BadgeTransitionController {
  const spec: MotionSpec =
    badgeMotion?.timing === undefined
      ? badgeVisibility
      : { ...badgeVisibility, timing: badgeMotion.timing };
  // Made once, on the first change: a badge that starts absent (its first change shows it) or present (an instant first change).
  let attachment: Attachment | undefined;
  // Bumped by every change of state, so an exit that finishes after a newer
  // change does not hide the badge.
  let run = 0;

  return {
    setVisible(visible, instant = false) {
      const current = ++run;
      if (visible) element.style.visibility = '';
      // The document policy always applies, as it does to a menu and a snackbar.
      const jump = instant || reducedMotion() || motionPolicy.reduced;
      attachment ??= attach(element, {
        presence: { enter: spec, enterOnAttach: false },
        present: jump ? visible : !visible,
      });
      const change = attachment.setPresent(visible);
      if (jump) {
        // The change is taken to its end at once: the state shows with no animation.
        const handle = attachment.binding('presence')?.handle;
        if (handle) seekToEnd(handle);
        if (!visible) element.style.visibility = 'hidden';
        return;
      }
      void change.then((outcome) => {
        if (!visible && outcome === 'finished' && run === current) {
          element.style.visibility = 'hidden';
        }
      });
    },
    destroy() {
      run++;
      attachment?.detach();
      attachment = undefined;
    },
  };
}
