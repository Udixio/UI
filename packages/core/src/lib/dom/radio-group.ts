/**
 * Draws the value of a group on its native radio buttons. The browser selects the option that a person activates, and
 * deselects the one before: an adapter whose framework does not restore a controlled input calls this once it has asked for
 * the change, so that the options show the value of the group even when its owner refused.
 */
export function syncRadioGroup(
  group: HTMLElement,
  selectedValue: string | null,
): void {
  const radios = group.querySelectorAll<HTMLInputElement>(
    'input[type="radio"]',
  );
  for (const radio of radios) {
    if (radio.closest('[role="radiogroup"]') === group) {
      radio.checked = radio.value === selectedValue;
    }
  }
}
