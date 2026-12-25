# Net AI: Stage 12, say what you did, flip what you crave

Every earlier rule still applies (SPEC.md through STAGE11.md): nothing rewards eating
less, never "left/remaining/budget/goal", one amber button per view, Reduce Motion
respected, burn is never worked out by AI.

Craving Flip has since become one card that turns over (DESIGN.md, "The everyday
moments"). What a flip is, where it comes from and how it is logged still hold.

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

- **Pick a craving.** The screen opens on 14 big emoji tiles (pizza, burger, fries, ice
  cream, chocolate, cookies, chips, donut, mac and cheese, fried chicken, nachos,
  milkshake, cake, pancakes) that pop in one after another, a "+25 XP a flip" chip and,
  once there are some, "N flips so far". One tap flips it. Any other craving can still be
  typed, with **Flip it** (the one amber button).
- **The flip.** The craving's emoji rocks inside a glowing ring with three face-down "?"
  cards ("Flipping ice cream") for about a second, then the flips turn over one at a
  time with a tick each. With Reduce Motion there's no shuffle and the cards are simply
  there.
- **The flips.** A **Your craving** card up top (emoji, name, portion, calories, protein)
  so every flip reads against it. "3 flips, same hit". Each card has its number, the
  gain line, a **protein boost bar** from the craving's protein to the flip's ("Protein
  7g to 26g"), and protein, calorie and fiber chips. The card with the most protein
  wears a **Most protein** tag (and the most fiber, a **Most fiber** tag, when that's a
  different card).
- **Built-in flips** (`core/flips.ts`): each popular craving has three flips with real
  recipes, so it's instant, works offline and uses no AI action (guests keep their 3).
  Every flip has more protein or more fiber than the craving, and each "+Xg" in its gain
  line is checked against the numbers in tests. Typed cravings that match one ("Dominos
  pepperoni pizza", "mac n cheese", "chicken nuggets") use it too, with a **More ideas
  for "..."** link that asks the AI for the exact words.
- **Personal.** Only flips that suit the eating style from Make it yours show (diet and
  foods to skip), with "Picked for how you eat". Every craving has a vegetarian and a
  vegan flip. If none suit (say, pizza while skipping gluten), the AI flips it instead,
  following the same eating style.
- **The recipe** opens at once for a built-in flip (from the AI for others): a hero card
  with the emoji, name, gain line and chips, "vs Pepperoni pizza: Protein 24g to 42g",
  then the swipeable steps. **Flip it!** logs it.
- **Craving flipped!** Confetti, the craving's emoji turning into a check, a **+25 XP**
  pill that springs in, "+19g protein vs the original" and "Flip number 5". It heads
  home on its own after a few seconds (or **Back home**), where Home plays the log and
  the Craving Flip counter ticks up.
- **Saving.** A built-in flip is saved only when a flip is logged from it: a new outbox
  step (`swap_insert`) writes its row (with its recipes, `origin 'library'`) just before
  the meal, and the meal waits while that step waits, so the link always holds, even
  offline. The insert policy from part 1's migration lets the phone add only its own,
  unchosen built-in flips. "Just log the original" logs the craving's own dish with no
  flip saved and nothing counted.
