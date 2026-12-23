/**
 * The motions an author writes on a component, and what a refusal of one reports, for the reservation tests of the controllers:
 * an author's `hover` attached through the real `attach`, and the console report development makes of it.
 */
import { attach, defineMotion, type Attachment } from '@udixio/motion';
import { expect, vi } from 'vitest';

defineMotion('author-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('author-grow', { keyframes: [{ scale: 1 }, { scale: 1.1 }] });
defineMotion('author-lift', { keyframes: [{ y: 0 }, { y: -8 }] });
defineMotion('author-width', {
  keyframes: [{ width: '40px' }, { width: '80px' }],
});
defineMotion('author-min-width', {
  keyframes: [{ minWidth: '40px' }, { minWidth: '80px' }],
});

/** An author's `hover` with a motion, attached in development. */
export function authorHover(element: HTMLElement, motion: string): Attachment {
  return attach(element, { hover: motion }, { development: true });
}

/** The messages a console spy received, as strings. */
export function reportsOf(spy: { mock: { calls: unknown[][] } }): string[] {
  return spy.mock.calls.map((call) => String(call[0]));
}

/** The report development makes when `motion` is refused on the `owner` element for writing `what`. */
export function refusalOf(motion: string, owner: string, what: string): string {
  return `[@udixio/motion] "${motion}" ignored: ${owner} animates ${what} on this element`;
}

/** Whether an animation of the element writes the WAAPI `property` in one of its keyframes. */
function writes(animation: Animation, property: string): boolean {
  return (
    animation.effect instanceof KeyframeEffect &&
    animation.effect
      .getKeyframes()
      .some(
        (frame) => (frame as Record<string, unknown>)[property] !== undefined,
      )
  );
}

/**
 * Asserts that the hover of `attachment` plays on `element`: it binds (a motion on a scale waits for the axis split to load), and
 * a pointer enter starts an animation of the `property` it writes.
 */
export async function expectHoverPlays(
  element: HTMLElement,
  attachment: Attachment,
  property: string,
): Promise<void> {
  await vi.waitFor(() => expect(attachment.binding('hover')).toBeDefined());
  element.dispatchEvent(new Event('pointerenter'));
  await vi.waitFor(() =>
    expect(
      element.getAnimations().some((animation) => writes(animation, property)),
    ).toBe(true),
  );
}
