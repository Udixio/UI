import { describe, expect, it } from 'vitest';
import type { ViewReading } from './composition-checks';
import { viewsAlikeFinding } from './views-alike';

const panel = (selector: string, section: number | null = 1): ViewReading => ({
  selector,
  section,
  picture: false,
});
const picture = (
  selector: string,
  section: number | null = 1,
): ViewReading => ({
  selector,
  section,
  picture: true,
});
const panels = (count: number): ViewReading[] =>
  Array.from({ length: count }, (_, index) => panel('div.card', index + 1));

describe('viewsAlikeFinding', () => {
  it('raises a WARN views-alike at the page when all the views are panels of text, and names the first with its section', () => {
    expect(viewsAlikeFinding(panels(5))).toEqual({
      level: 'WARN',
      kind: 'views-alike',
      message:
        'page: 5 of the 5 views are panels of text (the first: div.card, section 1), none holds a picture, a drawing or a chart',
    });
  });

  it('counts the views that hold a picture, and is raised at exactly three in four panels of text', () => {
    const views = [...panels(3), picture('div.frame', 4)];
    expect(viewsAlikeFinding(views)?.message).toBe(
      'page: 3 of the 4 views are panels of text (the first: div.card, section 1), 1 holds a picture, a drawing or a chart',
    );
  });

  it('is not raised below three in four panels of text: three panels and two pictures in five views', () => {
    const views = [
      ...panels(3),
      picture('div.frame', 4),
      picture('div.frame', 5),
    ];
    expect(viewsAlikeFinding(views)).toBeNull();
  });

  it('says the pictures in the plural when there are two or more', () => {
    const views = [
      ...panels(6),
      picture('div.frame', 7),
      picture('div.frame', 8),
    ];
    expect(viewsAlikeFinding(views)?.message).toBe(
      'page: 6 of the 8 views are panels of text (the first: div.card, section 1), 2 hold a picture, a drawing or a chart',
    );
  });

  it('is not raised below four views, even when all of them are panels of text', () => {
    expect(viewsAlikeFinding(panels(3))).toBeNull();
    expect(viewsAlikeFinding([])).toBeNull();
  });

  it('names the first panel of text, not a view holding a picture before it, and no section when the view has none', () => {
    const views = [picture('div.frame', 1), ...panels(4).slice(1)];
    expect(viewsAlikeFinding(views)?.message).toBe(
      'page: 3 of the 4 views are panels of text (the first: div.card, section 2), 1 holds a picture, a drawing or a chart',
    );
    const unnumbered = [1, 2, 3, 4].map(() => panel('div.card', null));
    expect(viewsAlikeFinding(unnumbered)?.message).toBe(
      'page: 4 of the 4 views are panels of text (the first: div.card), none holds a picture, a drawing or a chart',
    );
  });
});
