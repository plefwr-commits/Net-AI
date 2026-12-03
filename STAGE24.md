# Net AI: Stage 24, more ways of eating, a livelier setup and check-in

Every earlier rule still applies (SPEC.md through STAGE23.md).

## More ways of eating

"How do you eat?" (Setup and Make it yours) now has big diet cards (Everything,
Pescatarian, Vegetarian, Vegan) and **Do you follow any of these?**: Kosher, Halal,
Keto, Low carb, Paleo, Mediterranean, No pork, No beef, No red meat (any number), next
to what's avoided. Chips pop when tapped, and a line sums it up: "Every recipe and idea
will fit: vegetarian, kosher, no nuts."

- Saved as `profiles.practices` (migration `20261218000100_stage24_practices.sql`,
  applied live).
- AI suggestions (meal ideas, What fits next, Craving Flip, recipes, workouts' profile)
  get one line per practice (`eatingPromptLines`). Deployed: meal-ideas, what-fits,
  swap, swap-recipe, workout-ideas.
- Built-in recipes (Cook this, Plan your week) and flips are checked by their name and
  ingredients (`suitsPractices`): kosher (no pork or shellfish, never meat with dairy),
  halal (no pork or alcohol), keto (no starches or sugars), low carb (no starchy staple
  in the dish's name), paleo (no grains, legumes or dairy), and the meats skipped.
  Mediterranean is a leaning for the AI.

## Setup

- **"Your plan: 44% built"**: a glowing bar under the step orbs that grows with every
  answer (half a step as soon as the current one is answered).
- **A line that answers back** under each question, springing in as it changes: "Hey
  Sam! Let's build your plan.", "Strength it is. Protein comes first.", "Your menu is
  getting personal." (Never a word about height or weight beyond "Locked in.")
- The card's icon turns into a check and bounces when answered.

## The check-in

- **A sky** over the moods: a floating moon until one is picked, then storm to sparkle
  (Good and Amazing get confetti and a sound), with its line, for a moment before the
  hours.
- **Hours** in a ring that fills toward the top of your sweet spot and turns gold in
  it; reaching the sweet spot bursts stars with a buzz and a ding ("Sweet spot!"). Each
  moon pops as it lights. "Feeling: Good" shows the mood picked.
- **Charge**: a band of light sweeps across the battery; Fully charged gets confetti.
  New **check-in streak** ("3-day check-in streak!") next to good nights in a row.
- **Pick your day**: the cards slide in one by one, the recommended one breathes, and
  the picked one's mission pops in line by line.
- **Your day is set!**: the badge spins in, the streak shows, and the mission pops in.
- Reduce Motion: no floating, bursts, sweeps or stagger.

Tests: `tests/core/practices.test.ts`, and the new cases in `tests/ui/dayCheckin.test.tsx`,
`tests/ui/setupScreens.test.tsx` and `tests/ui/settings.test.tsx`.
