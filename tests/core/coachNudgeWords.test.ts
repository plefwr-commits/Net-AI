import { COACH_VIBES } from '@core/coachChat.ts';
import type { PathSlot } from '@core/coachMoves.ts';
import { findBannedAiPhrase } from '@core/aiText.ts';

import { copy } from '@/copy/en-US.ts';

const BANNED = /\b(left|remaining|budgets?|goals?|skipp?(ed|ing)?|ate less|eating less)\b/i;
const SLOTS: PathSlot[] = ['breakfast', 'lunch', 'snack', 'dinner', 'late'];
const n = copy.coachNudge;

describe("a coach nudge's words", () => {
  it('talks in each vibe', () => {
    expect(n.title('hype', 'lunch', 'Sam')).toBe('Lunch is up, Sam!');
    expect(n.title('hype', 'dinner', null)).toBe('Dinner is up!');
    expect(n.title('chill', 'late', 'Sam')).toBe('Late snack time');
    expect(n.title('science', 'breakfast', 'Sam')).toBe('Breakfast window open');

    expect(n.body('hype', 'Chicken burrito bowl', 42, 74, 112, false)).toBe('Chicken burrito bowl, +42g puts you at 74g of 112g. Let\'s go!');
    expect(n.body('hype', 'Chicken burrito bowl', 42, 118, 112, false)).toBe('Chicken burrito bowl, +42g and you hit 112g. Target day!');
    expect(n.body('chill', 'Chicken burrito bowl', 42, 74, 112, false)).toBe('How about Chicken burrito bowl? It gets you to 74g of 112g.');
    expect(n.body('chill', 'Leftover chili', 30, 118, 112, true)).toBe('Leftover chili is on your plan. That lands you at 118g, past 112g.');
    expect(n.body('science', 'Chicken burrito bowl', 42, 74, 112, false)).toBe('Chicken burrito bowl: 42g protein, taking you to 74g (66% of 112g).');
    expect(n.body('science', 'Leftover chili', 30, null, 112, true)).toBe('Planned: Leftover chili: 30g protein, 27% of your 112g.');
    expect(n.body('hype', 'Turkey hummus wrap', 30, null, 112, false)).toBe("Turkey hummus wrap, +30g protein. Let's go!");
  });

  it('never says a banned word, in any vibe, meal or day', () => {
    const lines: string[] = [];
    for (const vibe of COACH_VIBES) {
      for (const slot of SLOTS) lines.push(n.title(vibe, slot, 'Sam'), n.title(vibe, slot, null));
      for (const after of [null, 40, 112, 150]) for (const planned of [false, true]) lines.push(n.body(vibe, 'Greek chicken pita', 38, after, 112, planned));
    }
    for (const line of lines) {
      expect(line).not.toMatch(BANNED);
      expect(findBannedAiPhrase(line)).toBeNull();
      expect(line).not.toContain(String.fromCodePoint(0x2014));
    }
  });
});
