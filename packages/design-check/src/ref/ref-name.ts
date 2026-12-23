// The name of a reference: the folder a ref run writes, <project>/.udixio/refs/<name>. It is given with --name, or read from
// the URL: the host without "www." and the path, as a slug (https://www.adyen.com/fr_FR is adyen-com-fr-fr). A name is a
// slug, so that it is one folder name and never a path. The URL must be an http or https one.
import { UsageError } from '../args';

/** The longest name: a folder name that every file system takes, with room left for the names of its files. */
export const MAX_REF_NAME_LENGTH = 80;
// A slug: lowercase letters and digits, the words joined by single dashes.
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WWW_PREFIX = /^www\./;
const TRAILING_DASHES = /-+$/;
const HTTP_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

/** The slug of a text: each run of characters other than letters and digits is one dash, and the dashes at its ends go. */
export function slugOf(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The URL as given, when it is an http or https URL; a UsageError otherwise (not a URL, or another protocol). */
export function checkRefUrl(value: string): string {
  let protocol: string;
  try {
    protocol = new URL(value).protocol;
  } catch {
    throw new UsageError(
      'ref needs an http or https URL, such as https://example.com/',
    );
  }
  if (!HTTP_PROTOCOLS.has(protocol))
    throw new UsageError(
      'ref needs an http or https URL, not ' + protocol + ' (' + value + ')',
    );
  return value;
}

/**
 * The name a reference takes when --name is not given: the host of its URL without "www." and its path, as a slug, at
 * most MAX_REF_NAME_LENGTH characters. The query and the fragment are not part of it.
 */
export function defaultRefName(url: string): string {
  const { host, pathname } = new URL(url);
  const name = slugOf(host.replace(WWW_PREFIX, '') + pathname);
  return name.slice(0, MAX_REF_NAME_LENGTH).replace(TRAILING_DASHES, '');
}

/** The name as --name gives it: a slug of at most MAX_REF_NAME_LENGTH characters; a UsageError otherwise. */
export function checkRefName(name: string): string {
  if (name.length > MAX_REF_NAME_LENGTH || !SLUG_PATTERN.test(name))
    throw new UsageError(
      '--name needs a slug of lowercase letters and digits joined by single dashes, at most ' +
        MAX_REF_NAME_LENGTH +
        ' characters, such as adyen-home',
    );
  return name;
}
