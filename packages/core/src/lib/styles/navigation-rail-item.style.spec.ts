import { describe, expect, it } from 'vitest';
import { navigationRailItemStyle } from './navigation-rail-item.style';
import { iHome } from '../icon';

type RailItemStyleState = Parameters<typeof navigationRailItemStyle>[0];

describe('navigationRailItemStyle', () => {
  it('clamps the item to the width of the rail, so a long label cannot widen it past the collapsed rail', () => {
    const classes = navigationRailItemStyle({
      label: 'Favorites',
      icon: iHome,
      iconSelected: iHome,
      isSelected: false,
      variant: 'vertical',
    } as RailItemStyleState).navigationRailItem.split(/\s+/);

    expect(classes).toContain('max-w-full');
  });
});
