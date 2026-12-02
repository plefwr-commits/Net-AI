# Net AI: Stage 13, collect your flips, beat your own

Every earlier rule still applies (SPEC.md through STAGE12.md): nothing rewards eating
less, never "left/remaining/budget/goal", one amber button per view, Reduce Motion
respected, burn is never worked out by AI. Progress never shows calories.

Nobody asked for this stage by name. It builds on Stage 12, so the two features just
made fun keep paying off over time and stay personal.

## 1. The flip collection

- Every built-in craving on Craving Flip has a **dot for each flip that suits the
  user's eating style**, lit once that flip has been made (logged). With all of them
  made the tile turns **gold with a star: mastered**.
- A chip at the top counts the whole collection: "5 of 42 flips collected" (the total
  follows the eating style, so a vegetarian's 42 is smaller).
- On a built-in craving's cards, each flip says **Made** (already collected) or **New**
  (not yet). AI flips have neither.
- "Craving flipped!" adds where the flip leaves its craving: "New flip collected! 2 of 3
  burger flips", or "Made again. 1 of 3 burger flips collected". The last one is
  **"Pizza mastered!"**: a gold card, a second burst of confetti, the badge sound, and
  it stays a little longer before heading home.
- Counted from logs, so it's honest: deleting a flip's meal takes it out again.
- Data: a built-in flip's row keeps its craving (`swaps.library_key`), and Home's
  one request returns the flips made (`flips_collected`: craving and option). Flips
  logged on the phone count at once, before the server has them. Migration
  `20261211000100_stage13_collect_bests.sql` (applied live; it also holds part 2's
  workout distance).

## 2. Power Up: pace and distance bests

- A Power Up described with a distance ("ran 5k in 28 min", "biked 20 miles in 70 min")
  keeps that distance (`workouts.distance_km`) for runs, walks, hikes, rides and swims.
- From those, **pace and distance personal bests** (`core/distanceBests.ts`): the
  **farthest** for each activity, and the **fastest**: pace (min per mile or km) for runs,
  walks and hikes, top speed (mph or km/h) for rides. Swims get farthest only.
- Honest numbers: a pace only counts over at least 1 km (3 km for a ride), and never
  faster than a person can go (a run quicker than 2:30 per km, a walk or hike quicker
  than 5:00 per km, a ride over 70 km/h). A tie goes to the earlier one. As with Stage
  10's bests, the first one sets a best; only a later one can beat it.
- **Live, while typing**: Power Up's "Read as" card shows a gold **Fastest yet!** or
  **Farthest yet!** chip the moment the words would beat a best, before logging.
- **On logging**: Home's "New personal best!" toast says it: "Fastest run yet: 8:41
  /mi." (alongside Stage 10's minute-based bests), with the badge sound.
- **On Progress**: Your moves gets **Pace and distance bests**, a row per activity
  ("Run: Farthest 6.2 mi · Fastest 9:01 /mi") with a **New** tag when one was set this
  week. Before there are any, it says how: describe a Power Up with a distance.
- Distances, paces and speeds only, in the user's units: never calories.
- Data: Home's request returns every workout with a distance over all history
  (`distance_workouts`, newest 1,000) and each recent workout's distance; logs and
  deletes on the phone count at once. Same migration as part 1 (applied live).
