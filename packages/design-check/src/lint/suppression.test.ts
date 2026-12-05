import { describe, expect, it } from 'vitest';
import { LineIndex, type SourcePosition } from './model';
import { Suppressions } from './suppression';

// The position of the start of a line, counted from 1, as the lint reports a finding on that line.
function lineStart(text: string, line: number): SourcePosition {
  const offset = text
    .split('\n')
    .slice(0, line - 1)
    .reduce((sum, current) => sum + current.length + 1, 0);
  return new LineIndex(text).positionAt(offset);
}

// The position of the first occurrence of a marker: where an element starts.
function at(text: string, marker: string): SourcePosition {
  const offset = text.indexOf(marker);
  if (offset < 0) throw new Error(`"${marker}" is not in the text`);
  return new LineIndex(text).positionAt(offset);
}

describe('Suppressions', () => {
  it('silences the next line, with its reason', () => {
    const text =
      'a\n{/* eslint-disable-next-line udixio/no-text-style-classes -- code reads in monospace */}\nb\nc';
    const suppressions = new Suppressions(text);
    expect(
      suppressions.silencing('no-text-style-classes', lineStart(text, 3)),
    ).toMatchObject({ reason: 'code reads in monospace' });
    expect(
      suppressions.silencing('no-text-style-classes', lineStart(text, 2)),
    ).toBeNull();
    expect(
      suppressions.silencing('no-text-style-classes', lineStart(text, 4)),
    ).toBeNull();
  });

  it('silences the rules it names and no other', () => {
    const text =
      '// eslint-disable-next-line udixio/prefer-flex, udixio/no-side-stripe\nx';
    const suppressions = new Suppressions(text);
    expect(
      suppressions.silencing('prefer-flex', lineStart(text, 2)),
    ).toMatchObject({ reason: null });
    expect(
      suppressions.silencing('no-side-stripe', lineStart(text, 2)),
    ).not.toBeNull();
    expect(
      suppressions.silencing('no-tailwind-classes', lineStart(text, 2)),
    ).toBeNull();
  });

  it('silences nothing when the directive names no rule', () => {
    const text = 'x // eslint-disable-line\n/* eslint-disable */\ny';
    const suppressions = new Suppressions(text);
    expect(
      suppressions.silencing('prefer-flex', lineStart(text, 1)),
    ).toBeNull();
    expect(
      suppressions.silencing('prefer-flex', lineStart(text, 3)),
    ).toBeNull();
  });

  it('silences from a disable to its enable', () => {
    const text =
      'a\n/* eslint-disable udixio/prefer-flex -- generated */\nb\nc\n/* eslint-enable udixio/prefer-flex */\nd';
    const suppressions = new Suppressions(text);
    expect(
      suppressions.silencing('prefer-flex', lineStart(text, 1)),
    ).toBeNull();
    expect(
      suppressions.silencing('prefer-flex', lineStart(text, 3)),
    ).toMatchObject({
      reason: 'generated',
    });
    expect(
      suppressions.silencing('prefer-flex', lineStart(text, 4)),
    ).not.toBeNull();
    expect(
      suppressions.silencing('prefer-flex', lineStart(text, 6)),
    ).toBeNull();
  });

  it('silences to the end of the file when nothing enables', () => {
    const text = '/* eslint-disable udixio/prefer-flex */\na\nb';
    expect(
      new Suppressions(text).silencing('prefer-flex', lineStart(text, 3)),
    ).not.toBeNull();
  });

  it('reads a directive written as an HTML comment', () => {
    const text =
      '<!-- eslint-disable-next-line udixio/no-native-buttons -- a slider thumb -->\n<button>';
    expect(
      new Suppressions(text).silencing('no-native-buttons', lineStart(text, 2)),
    ).toMatchObject({ reason: 'a slider thumb' });
  });

  it('takes no word that only starts like a directive for one', () => {
    const text = '// eslint-disabled-next-line udixio/prefer-flex\nx';
    expect(
      new Suppressions(text).silencing('prefer-flex', lineStart(text, 2)),
    ).toBeNull();
  });

  it('silences the element right after a comment that names its rule, with the reason', () => {
    const text =
      '{/* udixio/no-native-buttons -- a slider thumb */}\n<button role="slider" />';
    expect(
      new Suppressions(text).silencing(
        'no-native-buttons',
        at(text, '<button'),
      ),
    ).toMatchObject({ reason: 'a slider thumb' });
  });

  it('silences the element on the same line when only the braces of the comment come between', () => {
    const text =
      '<div>{/* udixio/no-native-buttons -- a slider thumb */}<button /></div>';
    expect(
      new Suppressions(text).silencing(
        'no-native-buttons',
        at(text, '<button'),
      ),
    ).not.toBeNull();
  });

  it('takes a line comment as well', () => {
    const text =
      'const a = (\n  // udixio/no-native-buttons -- the file picker\n  <button />\n);';
    expect(
      new Suppressions(text).silencing(
        'no-native-buttons',
        at(text, '<button'),
      ),
    ).toMatchObject({ reason: 'the file picker' });
  });

  it('does not silence an element that another element comes between and the comment', () => {
    const text =
      '<div>{/* udixio/no-native-buttons -- a slider thumb */}<p>x</p><button /></div>';
    expect(
      new Suppressions(text).silencing(
        'no-native-buttons',
        at(text, '<button'),
      ),
    ).toBeNull();
  });

  it('silences only the rule the comment names', () => {
    const text = '{/* udixio/no-side-stripe -- a tab marker */}\n<button />';
    expect(
      new Suppressions(text).silencing(
        'no-native-buttons',
        at(text, '<button'),
      ),
    ).toBeNull();
  });

  it('needs a reason: a comment that names a rule alone silences nothing', () => {
    const text = '{/* udixio/no-native-buttons */}\n<button />';
    expect(
      new Suppressions(text).silencing(
        'no-native-buttons',
        at(text, '<button'),
      ),
    ).toBeNull();
  });
});
