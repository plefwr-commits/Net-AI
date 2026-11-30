import { findBannedAiPhrase, findBannedAiPhraseDeep, sanitizeAiDeep, sanitizeAiText } from '@core/aiText.ts';

const EM_DASH = String.fromCodePoint(0x2014);
const CHOCOLATE = String.fromCodePoint(0x1f36b);
const MUSCLE_TONE = String.fromCodePoint(0x1f4aa, 0x1f3fd);
const HEART = String.fromCodePoint(0x2764, 0xfe0f);

describe("Claude's text: banned phrases", () => {
  it('rejects guilt-free, cheat and bad food in any form', () => {
    expect(findBannedAiPhrase('A guilt-free brownie')).toBe('guilt-free');
    expect(findBannedAiPhrase('Guilt free cookies')).toBe('guilt-free');
    expect(findBannedAiPhrase('Cheat day pizza')).toBe('cheat');
    expect(findBannedAiPhrase('No more cheating')).toBe('cheat');
    expect(findBannedAiPhrase('It is not a bad food')).toBe('bad food');
    expect(findBannedAiPhraseDeep({ options: [{ gain_line: 'Totally guiltfree' }] })).toBe('guilt-free');
  });

  it('does not trip on ordinary food words', () => {
    for (const text of ['Cheddar omelet', 'Cheesecake swap', 'Bad Bunny bowl', 'Leftover chili, remaining half']) {
      expect(findBannedAiPhrase(text)).toBeNull();
    }
  });
});

describe("Claude's text: em dashes and emoji are replaced, not rejected", () => {
  it('turns an em dash into a comma', () => {
    expect(sanitizeAiText(`Chocolate${EM_DASH}same hit`)).toBe('Chocolate, same hit');
    expect(sanitizeAiText(`+25g protein ${EM_DASH} same chocolate hit`)).toBe('+25g protein, same chocolate hit');
    expect(sanitizeAiText(`Rich, ${EM_DASH} creamy`)).toBe('Rich, creamy');
    expect(sanitizeAiText(`${EM_DASH} Creamy`)).toBe('Creamy');
  });

  it('removes emoji, including skin tones and joiners', () => {
    expect(sanitizeAiText(`Chocolate shake ${CHOCOLATE}`)).toBe('Chocolate shake');
    expect(sanitizeAiText(`Strong ${MUSCLE_TONE}!`)).toBe('Strong!');
    expect(sanitizeAiText(`Love ${HEART} it`)).toBe('Love it');
  });

  it('cleans every string in a response', () => {
    expect(sanitizeAiDeep({ a: [`x${EM_DASH}y`], b: 3, c: { d: `ok ${CHOCOLATE}` } })).toEqual({ a: ['x, y'], b: 3, c: { d: 'ok' } });
  });
});
