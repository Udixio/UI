import { describe, expect, it } from 'vitest';
import { navigationRailStyle } from './navigation-rail.style';

type RailStyleState = Parameters<typeof navigationRailStyle>[0];

const railClassesOf = (isExtended: boolean) =>
  navigationRailStyle({ isExtended, alignment: 'top', variant: 'standard', className: undefined } as RailStyleState).navigationRail.split(/\s+/);

const segmentsClassesOf = (isExtended: boolean) =>
  navigationRailStyle({
    isExtended,
    alignment: 'top',
    variant: 'standard',
    className: undefined,
  } as RailStyleState).segments.split(/\s+/);

describe('navigationRailStyle', () => {
  it('aligns the segments the same way collapsed and extended, so the items keep their content width through a collapse', () => {
    // Regression: `items-stretch` while collapsed stretched each item to the width of the segments, which is still the extended
    // rail's 220 px on the first frame of the collapse: the item jumped by 70 px before its motion started.
    expect(segmentsClassesOf(false)).toContain('items-start');
    expect(segmentsClassesOf(true)).toContain('items-start');
  });

  it('gives the rail the same classes collapsed and extended, so its width is moved only by the width controller', () => {
    // Regression: a width class that depends on the extended state (`max-w-24`, `min-w-[220px]`) changes the rail's
    // width in the same frame as the state, before any motion can interpolate it.
    expect(railClassesOf(true)).toEqual(railClassesOf(false));
    expect(railClassesOf(false)).not.toContain('min-w-[220px]');
    expect(railClassesOf(false)).not.toContain('max-w-24');
  });
});
