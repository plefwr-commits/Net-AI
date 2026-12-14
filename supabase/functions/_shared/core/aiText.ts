// Rules for text Claude returns (separate from our own app copy rules).
//
// - Banned phrases make the response invalid, so it is retried once and then
//   falls back: "guilt-free", "cheat", "bad food" (and in Spanish "sin culpa",
//   "trampa", "comida mala").
// - Em dashes and emoji are cleaned up automatically, never retried:
//   an em dash becomes a comma, emoji are removed.

const BANNED_AI_PHRASES: readonly { label: string; pattern: RegExp }[] = [
  { label: 'guilt-free', pattern: /guilt[\s\-\u2010\u2011]*free/i },
  { label: 'cheat', pattern: /\bcheat/i },
  { label: 'bad food', pattern: /\bbad[\s\-]+foods?\b/i },
  // Stage 53: the same rules for a Spanish answer.
  { label: 'sin culpa', pattern: /\bsin\s+culpas?\b/i },
  { label: 'trampa', pattern: /\btrampas?\b/i },
  { label: 'comida mala', pattern: /\bcomidas?\s+mal[ao]s?\b/i },
];

export function findBannedAiPhrase(text: string): string | null {
  for (const { label, pattern } of BANNED_AI_PHRASES) {
    if (pattern.test(text)) return label;
  }
  return null;
}

/** Finds a banned phrase in any string inside a parsed response. */
export function findBannedAiPhraseDeep(value: unknown): string | null {
  if (typeof value === 'string') return findBannedAiPhrase(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findBannedAiPhraseDeep(item);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) {
      const hit = findBannedAiPhraseDeep(item);
      if (hit) return hit;
    }
  }
  return null;
}

const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{1F1E6}-\u{1F1FF}\u200D\uFE0F\u20E3]/gu;

export function sanitizeAiText(text: string): string {
  return text
    .replace(EMOJI, '')
    .replace(/\s*\u2014\s*/g, ', ')
    .replace(/,(\s*,)+/g, ',')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[\s,]+/, '')
    .replace(/[\s,]+$/, '')
    .trim();
}

/** Applies sanitizeAiText to every string inside a parsed response. */
export function sanitizeAiDeep<T>(value: T): T {
  if (typeof value === 'string') return sanitizeAiText(value) as T;
  if (Array.isArray(value)) return value.map((item) => sanitizeAiDeep(item)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = sanitizeAiDeep(item);
    return out as T;
  }
  return value;
}
