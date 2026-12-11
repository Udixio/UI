import { describe, expect, it } from 'vitest';
import { boardHtml, LABEL_STRIP_HEIGHT } from './filmstrip-stitch';

const PNG = Buffer.from('picture');
const IMAGE =
  '<img src="data:image/png;base64,' + PNG.toString('base64') + '">';

describe('boardHtml', () => {
  it('sets two pictures in the columns asked, with the gap between them, and each label in a strip above its picture', () => {
    const html = boardHtml(
      [
        { label: 'yours', png: PNG, height: 900 },
        { label: 'reference: a', png: PNG, height: 900 },
      ],
      { columnWidths: [720, 1440], gap: 8, labels: 'above' },
    );
    expect(html).toContain(
      'grid-template-columns:720px 1440px;gap:8px;align-items:start',
    );
    expect(html).toContain(
      '<figure><figcaption>yours</figcaption><div class="picture" style="height:900px">' +
        IMAGE +
        '</div></figure>',
    );
    expect(html).toContain(
      '<figcaption>reference: a</figcaption><div class="picture" style="height:900px">',
    );
    expect(html).toContain(
      'figcaption{display:block;height:' + LABEL_STRIP_HEIGHT + 'px',
    );
  });

  it('cuts a picture at the height its frame gives, and shows a picture whole when no height is given', () => {
    const cut = boardHtml([{ label: 'x', png: PNG, height: 40 }], {
      columnWidths: [400],
      gap: 4,
      labels: 'above',
    });
    expect(cut).toContain('.picture{overflow:hidden}');
    expect(cut).toContain('<div class="picture" style="height:40px">');

    const whole = boardHtml([{ label: 'x', png: PNG }], {
      columnWidths: [400],
      gap: 4,
      labels: 'over',
    });
    expect(whole).toContain(
      '<figure>' + IMAGE + '<figcaption>x</figcaption></figure>',
    );
    expect(whole).not.toContain('class="picture"');
  });

  it('sets the labels over the top left corner of the pictures when asked, as a strip of frames does', () => {
    const html = boardHtml([{ label: 't', png: PNG }], {
      columnWidths: [400],
      gap: 4,
      labels: 'over',
    });
    expect(html).toContain('figcaption{position:absolute;left:0;top:0');
    expect(html).not.toContain('align-items:start');
  });
});
