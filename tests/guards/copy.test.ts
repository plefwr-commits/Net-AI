// App copy rules, checked on every string in src/copy/en-US.ts.

import fs from 'node:fs';
import path from 'node:path';

import { findBannedAiPhrase } from '@core/aiText.ts';
import { copy } from '@/copy/en-US.ts';

const SAMPLE_ARGS = [0, 1, 38, 120, 1420, 2500];

function collect(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (typeof value === 'function') for (const n of SAMPLE_ARGS) collect((value as (n: number) => unknown)(n), out);
  else if (Array.isArray(value)) value.forEach((v) => collect(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collect(v, out));
  return out;
}

const strings = collect(copy);
const APP_BANNED_WORDS = /\b(left|remaining|budgets?|goals?)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;
const EM_DASH = String.fromCodePoint(0x2014);

describe('app copy', () => {
  it('has strings to check', () => {
    expect(strings.length).toBeGreaterThan(40);
  });

  it('never says left, remaining, budget or goal', () => {
    expect(strings.filter((s) => APP_BANNED_WORDS.test(s))).toEqual([]);
  });

  it('never says guilt-free, cheat or bad food', () => {
    expect(strings.filter((s) => findBannedAiPhrase(s))).toEqual([]);
  });

  it('has no em dashes or emoji, anywhere in the file', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/copy/en-US.ts'), 'utf8');
    expect(source.includes(EM_DASH)).toBe(false);
    expect(EMOJI.test(source)).toBe(false);
    expect(strings.filter((s) => s.includes(EM_DASH) || EMOJI.test(s))).toEqual([]);
  });

  it('uses US English spellings', () => {
    expect(strings.filter((s) => /\b(fibre|colour|flavour|favourite|yoghurt|programme)\b/i.test(s))).toEqual([]);
  });

  it('never praises eating less', () => {
    expect(strings.filter((s) => /\b(ate less|eating less|under again|well done staying under|skipp?ed)\b/i.test(s))).toEqual([]);
  });

  it('keeps the exact required lines', () => {
    expect(copy.calories.over(120)).toBe('120 over your max. Tomorrow resets.');
    expect(copy.calories.under(1420)).toBe('1,420 under your max');
    expect(copy.calories.toTarget(1420)).toBe('1,420 to your target');
    expect(copy.calories.targetReached).toBe('Target reached.');
    expect(copy.protein.toGo(38)).toBe('38g to go');
    expect(copy.protein.winLine).toBe('Protein hit. Strong day.');
    expect(copy.streak.restart).toBe('Fresh start. Log one meal to light it again.');
    expect(copy.streak.freezeUsed).toBe('Freeze used');
    expect(copy.setup.ageBlocked).toBe("Net AI is built for adults. Talk to a doctor or dietitian about what's right for you.");
    expect(copy.setup.estimatesLine).toBe('Net AI gives estimates, not medical advice.');
    expect(copy.log.estimate).toBe('Estimate. Adjust if needed.');
    expect(copy.log.stillSaving).toBe('Still saving');
    expect(copy.whatFits.atMax).toBe("At your max. If you're still hungry, this fits best.");
    expect(copy.swap.logOriginal).toBe('Just log the original');
    expect(copy.swap.tryAnother).toBe('Try another craving');
    expect(copy.reminders).toEqual(['Time to log? Snap your meal.', 'What are you eating? Snap it.', 'Protein check: 2 taps to log.']);
  });
});
