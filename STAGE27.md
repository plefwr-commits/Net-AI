# Net AI: Stage 27, Week Wrapped

Every earlier rule still applies (SPEC.md through STAGE26.md). Never calories or weight;
nothing rewards eating less; no new requests (built from Home's data on the phone).

Your Monday to Sunday week, told as a **story** you tap through and can share
(`screens/wrapped/WeekWrappedScreen.tsx`, route `/wrapped`).

- Full-screen slides, each on its own bright gradient, with story bars along the top that
  fill and move on by themselves. Tap the right side for the next one, the left third to
  go back, hold to pause, the X to close.
  1. "Your week, wrapped" and the dates, with a bobbing sparkle.
  2. **You showed up**: the days counting up, seven orbs popping in (lit for logged days).
  3. **Protein this week**: the grams counting up, "That's about 12 chicken breasts'
     worth", and the protein days.
  4. **Your best day**: the weekday, its score and tier (confetti, a buzz and bells for
     On fire and Legendary).
  5. **Your signature dish** (logged twice or more) with its picture, or your protein
     hero (the meal with the most protein).
  6. **You kept it moving**: Power Up minutes and days, quests, flips, sleep a night
     (from the check-ins), as tiles popping in.
  7. **Your week's title**: a mystery badge that flips over to reveal it, with confetti
     and a fanfare. The Protein Machine, The Mover, The Chef, The Flip Master, The Early
     Bird, The Sleep Champion, The Steady One, or The Fresh Start (a quiet week is a fresh
     start, never a failure). Whatever stood out most wins (`core/weekWrapped.ts`).
  8. **The card to share**: story-shaped (9:16), the title, four numbers (days, protein,
     best day, minutes moving, or quests or meals in a week without Power Ups), the
     signature dish. One amber button, "Share your week", plus "Watch again" and "Done".
- Which week: from Sunday 5pm it's this week; any other time, last week.
- **Home**: from Sunday 5pm to Tuesday, a glowing "Your week, wrapped" card leads the Now
  feed (after the morning check-in) until it's been watched. Watched weeks are kept on the
  phone for each user (cleared with the rest on sign-out and account delete).
- **Progress**: a "Week Wrapped" card under the title, any day (this week so far when
  last week is empty).
- Slides skip what's empty (no best day without a logged day, and so on).
- Events: `wrapped_viewed` (persona, days), `wrapped_shared` (persona), migration
  `20261220000100_stage27_wrapped_events.sql`.
- Reduce Motion: nothing moves on by itself; no counting, popping, flipping or bobbing.

Tests: `tests/core/weekWrapped.test.ts`, `tests/ui/weekWrapped.test.tsx`.
