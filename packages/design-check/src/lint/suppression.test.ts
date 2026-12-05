import { describe, expect, it } from 'vitest';
import { Suppressions } from './suppression';

describe('Suppressions', () => {
  it('silences the next line, with its reason', () => {
    const suppressions = new Suppressions(
      'a\n{/* eslint-disable-next-line udixio/no-text-style-classes -- code reads in monospace */}\nb\nc',
    );
    expect(suppressions.silencing('no-text-style-classes', 3)).toMatchObject({
      reason: 'code reads in monospace',
    });
    expect(suppressions.silencing('no-text-style-classes', 2)).toBeNull();
    expect(suppressions.silencing('no-text-style-classes', 4)).toBeNull();
  });

  it('silences the rules it names and no other', () => {
    const suppressions = new Suppressions(
      '// eslint-disable-next-line udixio/prefer-flex, udixio/no-side-stripe\nx',
    );
    expect(suppressions.silencing('prefer-flex', 2)).toMatchObject({
      reason: null,
    });
    expect(suppressions.silencing('no-side-stripe', 2)).not.toBeNull();
    expect(suppressions.silencing('no-tailwind-classes', 2)).toBeNull();
  });

  it('silences every rule when it names none', () => {
    const suppressions = new Suppressions('x // eslint-disable-line\ny');
    expect(suppressions.silencing('prefer-flex', 1)).not.toBeNull();
    expect(suppressions.silencing('prefer-flex', 2)).toBeNull();
  });

  it('silences from a disable to its enable', () => {
    const suppressions = new Suppressions(
      'a\n/* eslint-disable udixio/prefer-flex -- generated */\nb\nc\n/* eslint-enable udixio/prefer-flex */\nd',
    );
    expect(suppressions.silencing('prefer-flex', 1)).toBeNull();
    expect(suppressions.silencing('prefer-flex', 3)).toMatchObject({
      reason: 'generated',
    });
    expect(suppressions.silencing('prefer-flex', 4)).not.toBeNull();
    expect(suppressions.silencing('prefer-flex', 6)).toBeNull();
  });

  it('silences to the end of the file when nothing enables', () => {
    const suppressions = new Suppressions('/* eslint-disable */\na\nb');
    expect(suppressions.silencing('prefer-flex', 3)).not.toBeNull();
  });

  it('reads a directive written as an HTML comment', () => {
    const suppressions = new Suppressions(
      '<!-- eslint-disable-next-line udixio/no-native-buttons -- a slider thumb -->\n<button>',
    );
    expect(suppressions.silencing('no-native-buttons', 2)).toMatchObject({
      reason: 'a slider thumb',
    });
  });

  it('takes no word that only starts like a directive for one', () => {
    const suppressions = new Suppressions(
      '// eslint-disabled-next-line udixio/prefer-flex\nx',
    );
    expect(suppressions.silencing('prefer-flex', 2)).toBeNull();
  });
});
