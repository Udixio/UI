// The accepted findings of a project: a WARN that .udixio/design.json accepts is printed as an INFO "accepted" line with
// the reason the project gave, by every command that prints findings. A FAIL is never accepted: a lint rule is silenced
// at its source line instead (the Lint section of the README).
import type { AcceptEntry } from './design-config';
import type { Finding } from './finding';
import { placeEnd } from './finding-label';

/** The kind of an accepted finding: it prints as "INFO accepted <kind> <where>: <reason>". */
export const ACCEPTED_KIND = 'accepted';

/** The place of a finding: its message up to the colon that ends it (see placeEnd). */
export function placeOf({ message }: Pick<Finding, 'message'>): string {
  return message.slice(0, placeEnd(message));
}

/** Whether an entry accepts a finding: a WARN of its kind, in a place that holds its where when it has one. */
export function accepts(entry: AcceptEntry, finding: Finding): boolean {
  return (
    finding.level === 'WARN' &&
    finding.kind === entry.kind &&
    (entry.where === undefined || placeOf(finding).includes(entry.where))
  );
}

/**
 * The findings with each WARN that an entry accepts turned into an INFO accepted finding; the first entry that accepts
 * a finding gives its reason. Any other finding stays as it is, and an accepted one keeps what it carries besides its
 * level, kind and message (the width of a probe, say).
 */
export function applyAccepted<F extends Finding>(
  findings: readonly F[],
  accept: readonly AcceptEntry[],
): F[] {
  return findings.map((finding) => {
    const entry = accept.find((candidate) => accepts(candidate, finding));
    if (entry === undefined) return finding;
    return {
      ...finding,
      level: 'INFO',
      kind: ACCEPTED_KIND,
      message: finding.kind + ' ' + placeOf(finding) + ': ' + entry.reason,
    };
  });
}
