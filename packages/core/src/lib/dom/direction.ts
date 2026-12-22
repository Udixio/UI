/**
 * Whether an element is laid out right to left. It is read from the computed style when it is asked for, so `dir` on any
 * ancestor counts, and so does a change of it.
 */
export function isRtl(element: Element): boolean {
  return (
    element.ownerDocument.defaultView?.getComputedStyle(element).direction ===
    'rtl'
  );
}

/**
 * The key a horizontal widget reads for a pressed key: `ArrowRight` always means "towards the end". In a right-to-left layout the
 * end is on the left, so the two horizontal arrows trade places there; any other key is returned as it is.
 * @param key - The `key` of the keyboard event.
 * @param element - The widget the key was pressed in, whose reading direction counts.
 */
export function resolveInlineKey(key: string, element: Element): string {
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return key;
  if (!isRtl(element)) return key;
  return key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
}
