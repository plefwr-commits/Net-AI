# Net AI: Stage 10, fun to start, fun to come back to

Every earlier rule still applies (SPEC.md through STAGE9.md): nothing rewards eating
less, never "left/remaining/budget/goal", one amber button per view, Reduce Motion
respected, Progress never shows calories.

## 1. About you, picked not typed

- Setup's About you is one question per card, with a row of step orbs at the top that
  fill with a check as each is answered, plus a "Nice." / "Got it." / "Locked in." pop,
  a haptic and the quest sound. Each card slides in (instantly with Reduce Motion, and
  the pop still shows, just without moving).
- The cards: who it's for (sex, and the pregnancy question where it applies), birthday,
  height, weight, then daily life (skipped while pregnant or breastfeeding, as before).
  Next stays off until the card is answered; Back steps back a card.
- Birthday is three spinning wheels (month, day, year) under a glowing band, with a
  haptic tick on each row. Nothing is picked until a wheel moves, then the age shows:
  "30 years strong." The day never runs past the month's end. Under 18 still goes to
  the block screen on Continue, before anything is saved.
- Height and weight are rulers dragged under a glowing needle: a tick and haptic on
  every notch, a big number above, and − / + to nudge by one. Height in lb-and-ft mode
  is one ruler in feet and inches (5'7"), with a figure that grows with it. Nothing is
  picked until the ruler first moves, or its big number is tapped ("Drag the ruler. If
  the number is right, tap it.").
- Screen readers get each wheel and ruler as an adjustable control (swipe up or down).
- The same pickers replace the typed fields in the Plan editor (Settings), all on one
  page there. The draft strings and every Stage 1 rule are unchanged.

## 2. Craving Flip and Power Up, on Home

- Swap It is now **Craving Flip** ("Same craving, more protein.") and logging a
  workout is **Power Up** ("Log a workout. Every move counts."): screen titles, the +
  menu tiles and Home's workouts list ("Today's Power Ups").
- Home has two glowing tiles right under the rings (above Today's quests): Craving Flip
  in the swap colors with a "+25 XP" chip (a swap's XP since Stage 5) and the flips so
  far, and Power Up in the energy colors with how many this week. A tap gives a select
  haptic and a springy press, and opens the screen.

## 3. Your moves on Progress

- Progress has a **Your moves** card (after the week's stats): this week's Power Up
  minutes in big type, "+45 min on last week" when it's more (or a neutral "Last week:
  105 min"), a glowing bar per day Monday to Sunday, and the **week streak**: weeks in
  a row with a Power Up. It counts weeks, not days, so rest days never break it, and
  this week never breaks it while it's still on.
- **Personal bests** as trophy chips: longest session, biggest day (minutes) and best
  week (Power Ups), each with a gold "New" tag when set this week. When a Power Up
  beats an earlier best, Home celebrates it with a "New personal best!" card (after any
  level, badge or week card; a first Power Up sets bests, it doesn't beat them).
- **Your workouts**: what you do most (activity, minutes, effort) from the last 35 days,
  most often first; one tap logs it again today ("Logged!"). A Power Up tile opens the
  screen. Minutes and counts only: Progress never shows calories.
- **XP**: each Power Up is +15 XP, for up to 2 a day (Progress's "How you earn XP"
  says so, and Home's Power Up tile shows "+15 XP"); the floating +XP shows as for
  meals. A new **Mover** badge: Power Up 5, 25 and 100 times.
- Home's one request returns `workout_days` (count, minutes, longest per day over all
  history; migration `20261208000100_stage10_workout_days.sql`, applied live), so XP,
  bests and the badge never lose what falls out of the 35-day rows. Older cached
  snapshots without it count only the recent rows until the next load.

## 4. Cook this, on Home

- Home has a **Cook this** card under Craving Flip and Power Up: a high-protein recipe
  for the meal of the moment (breakfast, lunch, snack or dinner, by the time of day),
  from a built-in library of 24 (6 per meal; `core/recipes.ts`). No AI call, so it
  works offline and before the Claude key is set. Each day starts on a different one.
- **Shuffle** flips the card to the next recipe (a 3D flip and a haptic; instant with
  Reduce Motion), and meal chips switch meals. The card shows protein, minutes and
  calories, and how many recipes you've cooked lately ("Chef!"). **More ideas** opens
  the AI Meal ideas deck on the Ideas tab.
- **Let's cook** opens the recipe sheet: tick off ingredients, tap each step as you
  finish it (a haptic tick and a filling bar, "2 of 4 steps"); when every step is done:
  confetti, the quests sound and "Chef mode: complete!". **I made it! Log it** logs one
  serving as an estimate (source `idea`), so Home's ripple, +XP and quests follow.
  Celebration cards wait while the sheet is open.
- A test keeps the library honest: every recipe has ingredients and steps, 100 to 800
  calories, 15g+ protein, protein the calories can hold, and none of the banned words.
