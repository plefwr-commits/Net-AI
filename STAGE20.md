# Net AI: Stage 20, workout ideas

Every earlier rule still applies (SPEC.md through STAGE19.md). Workout burn is still
never worked out by AI.

## Where

**Power Up** has a "Workout ideas" row at the top ("Ready-made or built for you").

## Workout ideas (`/workout-ideas`)

- Pick a **time** (10, 20, 30 or 45 min), a **place** (Home, Gym, Outside) and a
  **focus** (Full body, Strength, Cardio, Core, Stretch), and optionally a few words
  ("Only two dumbbells, go easy on my knees").
- **Ready to go**: the three best ready-made workouts for the picks, at once
  (`core/workoutIdeas.ts`, 15 workouts: place counts most, then focus, then time).
- **Make me a workout** (the one amber button): the AI builds three different workouts
  for the picks and the words, shown under "Made for you". One AI action, counted like
  meal ideas. At the limit or when it can't build one, the ready-made ones stay.
- Each card shows its time, intensity, rounds and moves, and **Start it**.
- Pregnant or breastfeeding: ready-made ones are easy ones and walks only, and the AI
  is told gentle, low-impact moves only.

## The player (`/workout-play`)

- Move by move: "Move 4 of 15", "Round 1 of 3", a bar filling, the move big in the
  middle with how much, a cheer, and "Up next".
- Timed moves count down on a ring (Pause and Resume); at zero a buzz, a ding and
  "Done! Nice work."
- The screen stays on. "Previous move" goes back.
- **Workout done!** with confetti, then **Log it as a Power Up**: the activity and
  intensity of the workout, for the minutes it really took (at least 5, at most half
  again the plan), with its name as the note. Burn comes from the MET table like any
  Power Up, so the day score gets its move points.

## How

- Edge Function `workout-ideas` (deployed): `{ minutes, place, focus, note }`, three
  workouts in a checked shape (2 to 10 moves, 1 to 6 rounds, timed moves can't run past
  half again the minutes), retried once, then a fallback. It needs `ANTHROPIC_API_KEY`.
- Events `day_recap_viewed`, `workout_ideas_made` and `workout_idea_done`
  (migration `20261215000100_stage20_events.sql`, applied live).
- Tests: `tests/core/workoutIdeas.test.ts`, `tests/edge/workoutIdeas.test.ts`,
  `tests/ui/workoutIdeas.test.tsx`.

## Fixed along the way: the AI functions couldn't read the database

The live check found that on the live project the Edge Functions' server role had no
access to any app table (new Supabase projects don't grant it by default), so meal
ideas, What fits next, Craving Flip's AI flips and workout ideas all answered "no
profile" or couldn't save. Migration `20261215000200_service_role_grants.sql` (applied
live) grants it read and write on every app table, now and for new ones. The test
database now matches the live one, and `tests/db/schema.test.ts` checks the grants.
