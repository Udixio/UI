import { describe, expect, it } from 'vitest';
import { navigationRailItemStyle } from './navigation-rail-item.style';
import { iHome } from '../icon';

type RailItemStyleState = Parameters<typeof navigationRailItemStyle>[0];

const classesOf = (variant: 'horizontal' | 'vertical') => {
  const styles = navigationRailItemStyle({
    label: 'Favorites',
    icon: iHome,
    iconSelected: iHome,
    isSelected: false,
    variant,
  } as RailItemStyleState);
  return {
    item: styles.navigationRailItem.split(/\s+/),
    container: styles.container.split(/\s+/),
    label: styles.label.split(/\s+/),
  };
};

describe('navigationRailItemStyle', () => {
  it('clamps the item to the width of the rail, so a long label cannot widen it past the collapsed rail', () => {
    expect(classesOf('vertical').item).toContain('max-w-full');
  });

  it('sets the type scale of each label by its axis, not by the variant, so a collapse does not change a font on its first frame', () => {
    // Regression: the label took `text-label-large` when horizontal and `text-label-medium` when vertical, so its font, and its
    // width, changed on the first frame of a collapse, before the motion read its start.
    for (const variant of ['horizontal', 'vertical'] as const) {
      const { item, container, label } = classesOf(variant);
      expect(container).toContain('text-label-large');
      expect(item).toContain('text-label-medium');
      expect(label.some((name) => name.startsWith('text-label-'))).toBe(false);
    }
  });
});
