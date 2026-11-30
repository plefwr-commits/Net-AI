# Net AI: Stage 3, moving and more ideas

Builds the "Later" list from SPEC.md. Every Stage 1 and Stage 2 rule, design token
and copy rule still applies unless this file changes it.

## Rules for everything in Stage 3

- Never reward eating less, and never treat exercise as a way to eat less. Workouts
  only ever add to the max. No line says "burned off", "earned" or "made up for".
- Banned words in copy: "goal", "left", "remaining", "budget", plus Stage 1's Claude
  bans ("guilt-free", "cheat", "bad food").
- Hidden for safety (pregnant or breastfeeding): the activity level picker is hidden
  and their number keeps the Stage 1 factor (1.4). Workout burn still adds to their
  max, because it can only raise it.
- Reduce Motion is respected everywhere.

## 1. Activity level

Replaces the fixed 1.4 activity factor. It describes daily life, not counting
workouts the user logs (those are added separately, so nothing counts twice).

| Level | Label | Detail | Factor |
| --- | --- | --- | --- |
| sitting | Mostly sitting | Desk work, little walking | 1.2 |
| light | Some walking | On your feet now and then | 1.4 (default) |
| active | On my feet a lot | Retail, nursing, lots of walking | 1.6 |
| very_active | Hard physical work | Building, farm work, lifting all day | 1.8 |

- The default is Some walking, the Stage 1 factor, so nobody's numbers change until
  they pick something else.
- Setup step 2 and the Plan editor show the picker under height. Setup stays under
  60 seconds: one tap, already set to Some walking.
- The safe floor still applies after the factor.
- Analytics: activity_level_set (level) on Setup and on each change.

Done when: each level gives the right number; pregnant or breastfeeding users never
see it and keep 1.4; existing profiles keep their numbers.

## 2. Workout burn

- Log a workout from Home: pick an activity (Walk, Run, Bike, Strength, Swim, Yoga,
  HIIT, Sports, Dance, Hike, Other), minutes (5 to 300) and how hard (Easy, Moderate,
  Hard). No AI: the estimate uses MET values from the Compendium of Physical
  Activities.
- Net burn = (MET - 1) x weight kg x hours, rounded to 10. The range shown is 80% to
  120% of it ("about 180 to 260 cal"); burn_logged is the middle.
- burn_share (Settings, default 50%) of today's logged burn is added to today's max
  (or target, for Gain), rounded to 10. Settings offers Off, Half and All.
- Home shows today's workouts under the meals (swipe to delete, like meals) and the
  max says how much came from workouts.
- What fits next counts the added burn as room.
- Workouts don't count toward streaks, milestones or recaps (those are about food).
- Offline first: workout_insert and workout_delete go through the outbox, like meals.
- Analytics: workout_logged (activity, intensity, minutes), workout_deleted,
  burn_share_changed (from, to).

Done when: the estimate matches the formula; the max moves by burn_share of the
burn, the same day only; deleting a workout takes it back off; offline logging works.

## 3. Meal ideas deck

- Home has a "Meal ideas" card (not an amber button; What fits next keeps Home's).
- Pick the meal (Breakfast, Lunch, Dinner, Snack; preset from the time of day, using
  the meal-slot names) and tap "Deal 5 ideas": one AI action deals five different
  ideas, each with a protein-first hook ("42g protein, ready in 15 minutes"), a
  portion, calories, protein, minutes, and its recipe. Swiping makes no more calls.
- Every idea fits the day's room the same way What fits next does (eaten so far,
  workouts included; light, protein-dense ideas at the max; Gain works toward the
  target). A deck with an idea over the room is retried once, then falls back.
- Swipe right (or "Log this one") logs it as a meal with source 'idea' and goes
  back to Home for the log reaction. Swipe the other way (or "Skip") shows the
  next card. Tap a card for its recipe. After the fifth: "That's the deck" and
  "Deal 5 more". Reduce Motion: no fly-off, the next card is simply there.
- Claude's banned words and the AI limits (guests 3 total, 40 a day) apply.
- Analytics: meal_ideas_opened, meal_ideas_dealt (meal, count), meal_idea_logged
  (meal, position).

Done when: five distinct ideas that fit; logging one logs exactly that idea; skipping
never logs; one AI action per deal.

## Not built yet

Near Me needs a places service and the user's location. It waits for a decision on
the provider.

## Decisions made while building

- Activity level is hidden while pregnant or breastfeeding and their factor stays
  1.4 whatever is stored; it is shown again (with the stored level) if that answer
  changes.
- A workout belongs to the app day it was logged on (stored as `date`), so a time
  zone change never moves it to another day.
- The bonus is rounded to 10 on the day's total; each row's "+N" is that workout's
  own share, rounded the same way, so the rows can differ from the total by 10.
- What fits next uses the bonus the phone shows (sent with the request, capped at
  3,000 on the server), the same way it already uses what the phone has eaten.
- The deck isn't stored: leaving the screen and coming back starts a new deal.
- Workouts can't be edited: delete and log again. Logging one pulses the rings and
  floats "+N cal room" (nothing floats when the share is Off).
