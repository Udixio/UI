/**
 * The comment that turns a rule off for the element right after it, with a reason:
 * `{/* udixio/<rule> -- a slider thumb *\/}` in JSX, or the same text as a block or a line comment.
 * Resolves the reason, or null when the text before the element holds no such comment.
 */
export function exceptionReason(
  precedingText: string,
  ruleName: string,
): string | null {
  const name = ruleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(
      `\\{\\s*\\/\\*\\s*udixio\\/${name}\\s+--\\s*([\\s\\S]*?)\\s*\\*\\/\\s*\\}\\s*$`,
    ),
    new RegExp(
      `\\/\\*\\s*udixio\\/${name}\\s+--\\s*([\\s\\S]*?)\\s*\\*\\/\\s*$`,
    ),
    new RegExp(`\\/\\/\\s*udixio\\/${name}\\s+--\\s*(.*?)\\s*\\n\\s*$`),
  ];
  for (const pattern of patterns) {
    const reason = pattern.exec(precedingText)?.[1]?.trim();
    if (reason) return reason;
  }
  return null;
}
