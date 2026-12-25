// A flip's own line says what it adds and what stays the same ("+18g protein,
// same cheesy pull"). Its card shows the numbers already, so from the line it
// only takes the promise.

/** "Same cheesy pull", or null when the line is only numbers. */
export function tasteOf(gainLine: string): string | null {
  const parts = gainLine
    .split(/[,;]\s+|\.\s+/)
    .map((p) => p.trim().replace(/\.$/, ''))
    .filter((p) => p !== '');
  while (parts.length > 0 && /\d/.test(parts[0])) parts.shift();
  const taste = parts.join(', ');
  return taste === '' ? null : taste[0].toUpperCase() + taste.slice(1);
}
