# Net AI: Stage 14, small phones and honest numbers

Every earlier rule still applies (SPEC.md through STAGE13.md).

A polish pass: every screen walked through at 360 x 740 (the most common small
Android size, narrower than any current iPhone), then fixed.

## Fixes

- **Plan's rulers open on your value.** Editing the plan, the weight and height rulers
  opened scrolled to their minimum (about 70 lb) when a value was already set, so one
  drag could set a wrong weight. A ruler now places itself on its value when it first
  lays out (and again if its width changes), without animating.
- **Diet choices fit.** Everything, Pescatarian, Vegetarian and Vegan sit two by two.
  Any four-option row (meal picks on Ideas and when adding to an earlier day) is a size
  smaller and tighter, so "Breakfast" fits.
- **Your usuals** show a protein pill and the calories side by side, instead of one
  pill wrapped onto two lines.
- **Unset personal bests** read quietly ("Not set yet" in small muted text).
- **Settings** names the foods skipped: "Getting stronger · Vegetarian · no nuts or
  dairy" (three or more: "skips 3 foods").
- **Flips everywhere.** Craving Flip's wording reaches every corner: "flips made" on
  Home and Progress, the **Flipper** badge, "Flip a craving" quests, "First craving
  flipped" and the coach line.
- **Craving Flip** drops an AI answer that arrives after the user went back.

## Two activities in one description

- "swam laps for half an hour and then 20 min of stretching" used to read as 50 minutes
  of swimming. Power Up now splits a description at "then", "and", "plus", "+", commas
  and semicolons, but only when every piece names a known activity and its own time
  (`parseWorkoutParts` in `core/workoutText.ts`), so "an hour and a half of basketball"
  and "1 hour and 15 min of swimming" stay whole.
- The Read as card lists each ("Read as 2 Power Ups": Swimming 30 min, 7 MET;
  Stretching 20 min, 2.3 MET), the estimate adds each one's own burn, and logging saves
  each as its own Power Up with its own words.
