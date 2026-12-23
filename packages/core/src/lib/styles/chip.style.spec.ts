import { describe, expect, it } from 'vitest';
import { chipStyle } from './chip.style';

type ChipStyleState = Parameters<typeof chipStyle>[0];

/** The class names of one element of an outlined chip with an icon, as a list. */
const classesOf = (
  element: keyof ReturnType<typeof chipStyle>,
  state: Partial<ChipStyleState> = {},
) =>
  chipStyle({
    label: 'Photos',
    variant: 'outlined',
    icon: 'check',
    className: undefined,
    ...state,
  } as unknown as ChipStyleState)[element].split(/\s+/);

describe('chipStyle', () => {
  it('gives the icon the primary colour while the chip has no container colour', () => {
    expect(classesOf('leadingIcon')).toContain('text-primary');
    expect(
      classesOf('leadingIcon', { isSelected: true, isEditing: true }),
    ).toContain('text-primary');
  });

  // Regression: the icon kept the primary colour, which a high contrast theme makes almost the same as the container.
  it.each(['outlined', 'elevated'] as const)(
    'gives the label and the icon of a selected %s chip the colour that goes on its container',
    (variant) => {
      const chip = classesOf('chip', { variant, isSelected: true });
      expect(chip).toContain('bg-secondary-container');
      expect(chip).not.toContain('bg-surface-container-low');
      expect(chip).toContain('text-on-secondary-container');

      const icon = classesOf('leadingIcon', { variant, isSelected: true });
      expect(icon).toContain('text-on-secondary-container');
      expect(icon).not.toContain('text-primary');
    },
  );
});
