import type { Finding } from './finding';

/**
 * Where the place of a finding ends in its message "where: detail": at the first colon followed by a space that is not
 * inside double quotes (a place can quote a text that holds one). The message's length when there is none.
 */
export function placeEnd(message: string): number {
  let quoted = false;
  for (let index = 0; index < message.length - 1; index++) {
    const character = message[index];
    if (character === '"') quoted = !quoted;
    else if (!quoted && character === ':' && message[index + 1] === ' ')
      return index;
  }
  return message.length;
}

/** The finding with label inserted after its place: "where [390px]: detail". */
export function labelPlace(finding: Finding, label: string): Finding {
  const end = placeEnd(finding.message);
  return {
    ...finding,
    message:
      finding.message.slice(0, end) + ' ' + label + finding.message.slice(end),
  };
}
