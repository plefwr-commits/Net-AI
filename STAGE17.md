# Net AI: Stage 17, Chef mode in a real kitchen, and your cookbook

Every earlier rule still applies (SPEC.md through STAGE16.md).

## Part 1: Chef mode in a real kitchen

- **The screen stays on** while Chef mode is open (`expo-keep-awake`), so floury hands
  never have to unlock the phone.
- **Read aloud.** A switch in the cook header reads each step out loud as it comes up
  (`expo-speech`), and says "Time's up" when a step's timer ends. Off by default and
  remembered on this phone (`cook/chefStore.ts`). Leaving the step or the screen stops
  the voice.
- **Timers keep watch when the phone is locked.** Starting a step's timer schedules a
  local notification for when it ends ("Time's up!" with the step); pausing, resetting
  or leaving the step cancels it (`cook/timerAlert.ts`). Phones only; the first timer
  asks for notification permission if it hasn't been asked yet.

## Part 2: Your cookbook

Every recipe the user saves with the heart, or cooks in Chef mode, lands in **Your
cookbook**, ready to cook again.

### Where

- **Chef mode**: a heart on the hero ("Save to your cookbook"), and again on "Chef mode:
  complete!" for a dish the user loved. Plating a dish adds it to the cookbook as cooked.
- **The cookbook** (`/cookbook`): opened from **You** (with how many dishes it holds) and
  from **Cook this** on Home ("Your cookbook" beside "More ideas"). It shows "8 dishes,
  cooked 21 times", filters **All**, **Saved** and **Most cooked**, and a card for each
  dish with its picture, protein, minutes and "Cooked 3 times" in gold (or "Not cooked
  yet"). The heart on a card takes a dish out of the saved ones; cooked dishes stay.
  **Cook it again** opens Chef mode, and cooking it through logs the meal (like Cook
  this). The one amber button is **Find something to cook** (Meal ideas).
- **The chef rank** now counts dishes cooked from the cookbook, so it follows the user
  to any phone (it used to be counted on the phone).

### How

- A recipe is kept under its picture's name ("chicken-pesto-flatbread-pizza",
  `cook/cookbook.ts`), with everything Chef mode needs: name, emoji, protein, calories,
  minutes, ingredients and steps. Calories are kept for logging and never shown.
- Changes go through the outbox, like meals: they show at once, work offline and save in
  the background. Two new ops: `cookbook_put` (the heart) and `cookbook_cook` (a dish
  cooked, with a phone-made id so a retried save never counts twice). Home's one request
  (`home_snapshot`) returns the cookbook (up to 300 recipes) and every cook (newest
  1,000), and `mergeLocal` adds what's still waiting to save.
- Migration `20261213000100_stage17_cookbook.sql` (applied live) adds `cookbook` and
  `cookbook_cooks`: private to each user (RLS), nothing for signed-out phones, cooks can
  only be added. A guest who signs up keeps their cookbook (a heart on either account
  stays), and deleting an account deletes it.
- Tests: `tests/db/stage17.test.ts`, `tests/ui/cookbook.test.tsx`, the cookbook cases in
  `tests/core/homeSnapshot.test.ts` and `tests/ui/chef.test.tsx`.
