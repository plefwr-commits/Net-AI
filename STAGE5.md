# Net AI: Stage 5, smoother and more rewarding

Every earlier rule still applies (SPEC.md, STAGE2.md, STAGE3.md, STAGE4.md). Nothing here
rewards eating less: everything that glows, fills or levels up comes from logging,
protein, swaps, workouts and streaks. No new AI calls, no new request per screen.

## 1. Smoother, and this week's day orbs

- React Compiler is on (`experiments.reactCompiler`): components and values are
  memoized automatically. The lint rules already keep the code compiler-safe.
- Home's rules run by the minute, not every second (the clock still ticks each second
  for "Still saving").
- Home shows seven small orbs, Monday to Sunday of this week, under the date. Each fills
  with that day's protein (orange to gold); a day that reaches the target turns full
  gold with a glow and a star; today has a bright outline; days still to come are
  hollow and can't be opened. They fill in one after another (instant with Reduce
  Motion).
- Tapping a day opens its sheet (slides up): a big orb with the day's protein, the
  target, one line about how it went, chips for meals, swaps and the day's energy, and
  the meals and workouts. The lines only say what went well:
  - target hit: "Protein target hit. That was a strong day."
  - logged: "You showed up and logged. Every log counts."
  - nothing logged: "Nothing logged. A fresh start is one meal away."
  - still to come: "Still to come."
- Analytics: day_orb_opened (today: true or false).

## 2. Orb or Rings, and color themes

Written when this part starts.

## 3. Levels

Written when this part starts.
