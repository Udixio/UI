/** Gives the focus to an editable text, with the caret after its last character. */
export function focusTextEnd(element: HTMLElement): void {
  element.focus();
  const { ownerDocument } = element;
  const selection = ownerDocument.defaultView?.getSelection();
  if (!selection) return;
  const range = ownerDocument.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}
