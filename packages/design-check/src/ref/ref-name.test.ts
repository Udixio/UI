// The name and the URL of a reference: the defaults read from a URL, and the checks of --name and of the URL.
import { describe, expect, it } from 'vitest';
import { UsageError } from '../args';
import {
  checkRefName,
  checkRefUrl,
  defaultRefName,
  MAX_REF_NAME_LENGTH,
  slugOf,
} from './ref-name';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('slugOf', () => {
  it('lowercases, turns each run of other characters into one dash, and drops the dashes at the ends', () => {
    expect(slugOf('Adyen.com/fr_FR')).toBe('adyen-com-fr-fr');
    expect(slugOf('  --Hello,  World!--  ')).toBe('hello-world');
    expect(slugOf('...')).toBe('');
  });
});

describe('defaultRefName', () => {
  it('is the host without www. and the path, as a slug', () => {
    expect(defaultRefName('https://www.adyen.com/fr_FR')).toBe(
      'adyen-com-fr-fr',
    );
    expect(defaultRefName('https://www.adyen.com/fr_FR/')).toBe(
      'adyen-com-fr-fr',
    );
    expect(defaultRefName('https://stripe.com')).toBe('stripe-com');
    expect(defaultRefName('http://localhost:5173/pricing?plan=pro#top')).toBe(
      'localhost-5173-pricing',
    );
  });

  it(`is at most ${MAX_REF_NAME_LENGTH} characters and ends with a letter or a digit`, () => {
    const name = defaultRefName('https://example.com/' + 'word-'.repeat(40));
    expect(name.length).toBeLessThanOrEqual(MAX_REF_NAME_LENGTH);
    expect(name).toMatch(SLUG);
  });
});

describe('checkRefName', () => {
  it('takes a slug as it is', () => {
    for (const name of [
      'adyen-home',
      'a',
      '2026',
      'a1-b2',
      'x'.repeat(MAX_REF_NAME_LENGTH),
    ])
      expect(checkRefName(name)).toBe(name);
  });

  it('refuses anything that is not a slug, or is too long, as a usage error', () => {
    const refused = [
      '',
      'Adyen',
      'adyen_home',
      'adyen home',
      '../outside',
      'a/b',
      '-a',
      'a-',
      'a--b',
      'café',
      'x'.repeat(MAX_REF_NAME_LENGTH + 1),
    ];
    for (const name of refused) {
      expect(() => checkRefName(name), name).toThrow(UsageError);
      expect(() => checkRefName(name), name).toThrow(/--name needs a slug/);
    }
  });
});

describe('checkRefUrl', () => {
  it('takes an http or https URL as it is, localhost included', () => {
    for (const url of [
      'https://example.com/',
      'http://localhost:5173/pricing',
      'http://127.0.0.1:4000',
    ])
      expect(checkRefUrl(url)).toBe(url);
  });

  it('refuses what is not an http or https URL, as a usage error', () => {
    for (const url of [
      '',
      'example.com',
      'https://',
      'ftp://example.com/file',
      'file:///etc/passwd',
      'javascript:alert(1)',
    ])
      expect(() => checkRefUrl(url), url).toThrow(UsageError);
    expect(() => checkRefUrl('file:///etc/passwd')).toThrow(/http or https/);
  });
});
