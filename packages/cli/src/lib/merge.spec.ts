import { hasConflictMarkers, mergeThreeWay, unifiedDiff } from './merge';

const labels = { yours: 'yours', base: 'base', theirs: 'theirs' };
const base = ['a', 'b', 'c', 'd', 'e', ''].join('\n');

describe('mergeThreeWay', () => {
  it('keeps the changes of both sides when they touch different lines', () => {
    const yours = base.replace('a', 'A');
    const theirs = base.replace('e', 'E');
    expect(mergeThreeWay({ yours, base, theirs, labels })).toEqual({
      content: ['A', 'b', 'c', 'd', 'E', ''].join('\n'),
      conflicts: 0,
    });
  });

  it('marks the lines both sides changed, with the labels given', () => {
    const result = mergeThreeWay({
      yours: base.replace('c', 'mine'),
      base,
      theirs: base.replace('c', 'upstream'),
      labels,
    });
    expect(result.conflicts).toBe(1);
    expect(result.content).toContain(
      '<<<<<<< yours\nmine\n=======\nupstream\n>>>>>>> theirs\n',
    );
    expect(hasConflictMarkers(result.content)).toBe(true);
  });
});

describe('unifiedDiff', () => {
  it('is empty for identical contents and names both sides otherwise', () => {
    expect(
      unifiedDiff(
        { label: 'a/x', content: base },
        { label: 'b/x', content: base },
      ),
    ).toBe('');
    const diff = unifiedDiff(
      { label: 'a/x', content: base },
      { label: 'b/x', content: base.replace('b', 'B') },
    );
    expect(diff).toContain('--- a/x');
    expect(diff).toContain('+++ b/x');
    expect(diff).toContain('-b\n+B');
  });
});

describe('hasConflictMarkers', () => {
  it('ignores a lone marker-like line', () => {
    expect(hasConflictMarkers('<<<<<<< only an opening line\n')).toBe(false);
  });
});
