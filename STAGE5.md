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

- Settings has "Your look" with a live preview. Home shows the day as:
  - Rings (the default): the energy ring around the protein ring, as before.
  - Orb: a glass orb that fills with glowing liquid toward the max (or target), with
    a rolling wave and bubbles rising, and a thin protein halo closing around it.
    With Reduce Motion the liquid is still. Over the max it is simply full, in the
    same colors (no warning tone).
- Colors: Lime (lime to mint, the default), Glacier (mint to aqua), Ocean (aqua to
  blue) and Citrus (yellow to lime). They color the energy ring or the liquid and the
  Energy dot. Protein stays orange to gold in every theme, so it always reads as
  protein. No purple, no red (the token guard checks every color).
- Saved on the profile (home_style, theme), so a new phone keeps the look. Saved at
  once and put back if the save fails. The Plan editor's "new numbers" view uses it
  too.
- Analytics: home_style_set (style), theme_set (theme).

## 3. Levels

- XP comes only from showing up: each day you log +20, each meal +10 (up to 6 a day),
  every 5g of protein +1 (up to 200g a day), each swap +25. Calories and targets play
  no part, so eating less is never worth more and changing the plan never takes XP
  away. Built from the all-time day totals Home already has (no request, no table).
- Levels: 100 XP to reach level 2, then each level asks for 50 more than the last.
  Names: Sprout, Spark, Steady, Fueled, Strong, Charged, Powerhouse, Unstoppable,
  Legend (then Legend 2, Legend 3...).
- Home: a gold badge by Settings with the level number in a ring of XP toward the next
  level (tap for Your progress). Each log floats "+N XP" with its calories and protein.
- A new level is celebrated once: a card drops in with confetti and a haptic ("Level 4.
  You're Fueled now. Keep showing up.") and tucks away after a few seconds. It waits
  while a full-screen moment is up, so the one-moment-per-open rule holds. The level
  last celebrated is kept on the phone per user; the first time a level is seen it is
  recorded quietly (no celebration for old progress).
- Your progress opens with the level card: XP toward the next level, XP in all, and
  how XP is earned.
- Analytics: level_up (level).
