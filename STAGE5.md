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

Written when this part starts.
