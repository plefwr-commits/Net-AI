# Net AI: Stage 12, say what you did, flip what you crave

Every earlier rule still applies (SPEC.md through STAGE11.md): nothing rewards eating
less, never "left/remaining/budget/goal", one amber button per view, Reduce Motion
respected, burn is never worked out by AI.

## 1. Power Up, in your own words

- Power Up has two ways in: **Pick it** (the tiles, minutes and effort, as before) and
  **Describe it**: type what you did, like "ran 5k in 28 min", "45 min heavy leg day",
  "1 hour of pickup basketball" or "swam laps for half an hour". Example chips fill it in
  one tap.
- It's read on the phone (`core/workoutText.ts`), no AI: about 40 activities (running,
  sprints, walking, hiking, cycling, spin, swimming, HIIT and CrossFit, weights, yoga, hot
  yoga, Pilates, stretching, Zumba, dancing, basketball, soccer, football, tennis,
  pickleball, volleyball, golf, baseball, hockey, boxing, martial arts, rowing, elliptical,
  stairs, jump rope, climbing, skating, skiing, paddling, yard work, housework), effort
  words (easy, brisk, heavy, intense, uphill...), times ("45 min", "1h15", "an hour and a
  half", "half an hour") and distances ("5k", "3 miles", "half marathon").
- Each becomes a MET from the Compendium of Physical Activities. With a distance and a
  time, runs, walks and rides use the **real pace** ("5k in 28 min" is 10.7 km/h: 10.4
  MET). The burn uses the same net formula as every workout, (MET - 1) x kg x hours, with
  the same range.
- A **Read as** card shows how it was read: the activity, minutes, distance, pace (mph or
  km/h by units) and the MET. If the activity isn't recognized, it says so and counts a
  general workout from the effort words. If the words don't give a time, the minutes
  picker shows.
- The words are kept as the workout's **note** (up to 140 characters) and shown in
  Home's list ("Ran 5k in 28 min, 28 min"). Migration
  `20261210000100_stage12_power_flip.sql` (applied live) adds the column and returns it
  in Home's request.

## 2. Craving Flip, made fun

Written when this part starts.
