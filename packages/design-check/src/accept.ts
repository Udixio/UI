// The accepted findings of a project: a WARN that .udixio/design.json accepts is printed as an INFO "accepted" line with
// the reason the project gave, by every command that prints findings. A FAIL is never accepted: a lint rule is silenced
// at its source line instead (the Lint section of the README).
import {
  DESIGN_CONFIG_PATH,
  REASON_PLACEHOLDER,
  type AcceptEntry,
} from './design-config';
import type { Finding } from './finding';
import { placeEnd } from './finding-label';

/** The kind of an accepted finding: it prints as "INFO accepted <kind> <where>: <reason>". */
export const ACCEPTED_KIND = 'accepted';

/**
 * The accept entry of a kind, as the JSON text to add to the accept list of .udixio/design.json. Its reason is the
 * placeholder: the project writes its own, and the config reader refuses the placeholder as a reason.
 */
export function acceptEntryText(kind: string): string {
  return (
    '{ "kind": ' +
    JSON.stringify(kind) +
    ', "reason": "' +
    REASON_PLACEHOLDER +
    '" }'
  );
}

/**
 * The line a command prints once after the WARN findings of a kind (see trailerLines in finding-docs.ts): the entry to
 * add to the accept list. A reason written anywhere else, in a plan or a report, does not accept the finding.
 */
export function acceptHintLine(kind: string): string {
  return (
    'accept: add ' +
    acceptEntryText(kind) +
    ' to the "accept" list of ' +
    DESIGN_CONFIG_PATH
  );
}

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
