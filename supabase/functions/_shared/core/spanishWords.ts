// Stage 53: matching Spanish words in what people type. JavaScript's \b only
// knows a to z, so a word that ends in an accent ("café", "maní") never ends a
// \b match, and "ñ" splits a word in two. These patterns use letter-aware
// edges instead. Write the words lowercase; the text is lowercased first.

const LETTER = 'a-z0-9áéíóúñü';

/** A pattern that matches any of the alternatives as whole words ("comer|cenar"). */
export function spanishWords(alternatives: string): RegExp {
  return new RegExp(`(?:^|[^${LETTER}])(?:${alternatives})(?![${LETTER}])`, 'i');
}

/** The same, for words that start a phrase whose end is open ("antoj" finds "antojo", "antojitos"). */
export function spanishStems(alternatives: string): RegExp {
  return new RegExp(`(?:^|[^${LETTER}])(?:${alternatives})`, 'i');
}
