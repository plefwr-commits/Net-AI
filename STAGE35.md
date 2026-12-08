# Net AI: Stage 35, Coach nudges (your meal reminders name the next dish)

Every earlier rule still applies (SPEC.md through STAGE34.md).

A plain "time to log" reminder is easy to swipe away. In Stage 35 the meal reminders come
from the coach: at lunch the phone says "Lunch is up, Sam!" and "Chicken burrito bowl,
+42g puts you at 74g of 112g. Let's go!". The dish is the same one Plan my day shows for
that meal, and tapping the reminder opens it as **the next stop**: one screen with the
dish, how far it gets today, and Log it, Cook it or Swap dish.

## The nudge

- It replaces the words of the meal reminders that already exist (up to two a day, at
  the times you usually eat, or 12:30pm before the app knows them). No extra reminders,
  and the evening streak saver stays as it was.
- The words follow the coach's vibe:
  - Hype: "Lunch is up, Sam!" / "Chicken burrito bowl, +42g puts you at 74g of 112g.
    Let's go!" (or "...and you hit 112g. Target day!")
  - Chill: "Lunch time" / "How about Chicken burrito bowl? It gets you to 74g of 112g."
  - Science: "Lunch window open" / "Chicken burrito bowl: 42g protein, taking you to 74g
    (66% of 112g)."
  - Gentle mode always talks chill.
- A dish from **Plan your week** for that meal comes first ("Planned: Sheet pan chicken
  fajitas, +46g...").
- For a day that hasn't started yet the nudge names that day's dish without "puts you
  at" (nothing is logged yet). The dishes change from day to day.
- Nothing to say means no nudge words: once the protein target is hit, or that meal is
  already logged, the plain reminder words are used (and a reminder never fires for a
  meal already logged).
- The words stay current: logging, a reroll in the coach, a change of vibe or a change
  to Plan your week reschedules them.

## The next stop (`/stop`)

- Opened from a nudge, or by tapping any stop on Plan my day's path in the coach.
- **Lunch is up**: the dish's picture with a protein badge that pops in, its name,
  minutes and calories (if calories are shown), and a "From your week plan" tag for a
  planned dish.
- The bar from Talk to log: "Gets you to 55g of 112g" (or "Protein target hit!").
- **Your day** as a route: meals already logged (checked off), this stop glowing, the
  stops after it (planned ones tagged), and a trophy where the day lands ("Lands at
  127g. Target hit!").
- **Log it** logs the dish and goes back (Home celebrates it as usual). **Cook it**
  starts Chef mode; finishing logs it. **Swap dish** deals another one, and the coach and
  the nudges move with it (not for a planned dish). **Ate something else? Just say it**
  opens Talk to log.
- If the meal asked for is already covered, it shows the next one. Once the target is
  hit: "Protein target hit!" with confetti and Back to Home.

## Turning it on and off

- In the coach, Plan my day has **Nudge me at each stop**. It turns on meal reminders if
  they were off and asks the phone for notifications. After that it reads **Nudges on**.
  If the phone says no it shows Open phone settings; if saving fails, it says so and the
  button stays.
- Settings, under Meal reminder: a **Coach nudges** switch (on by default) and the next
  nudge word for word: "Next nudge, 12:30pm: Lunch is up, Sam! ...", or "tomorrow 7:30am".
  Off means plain reminder words. It's kept on the phone, like the meal switches.
- The web link has no reminders, so it has no Nudge me button; the next stop opens from
  the coach's path.

## Rules

- Nothing new rewards eating less: the nudge and the stop only add protein.
- A nudge never says left, remaining, budget or goal, and never shows calories.
- Reduce Motion: the stop's badge, glow and route stay still.

## How

- `core/coachMoves.ts`: `proteinPath` takes `fixed` (dishes from Plan your week) and
  keeps them in their meal, picking around them. `pathSlotAt`, `pathSlotStart`,
  `PATH_DAY_START`. Same path as before when nothing is planned.
- `core/coachNudges.ts` (pure): `nudgeFor(reminder, day)` (the stop for that meal, as
  the day stands now or at the reminder's time), `baseReroll(date)` (dishes that change
  by day), `nudgeIdFor`/`nudgeSlotFromId` (the reminder id carries the meal and a
  fingerprint of the words, so changed words reschedule).
- `coach/coachChat.ts`: today's reroll is saved (`pathReroll`) so the coach, the next
  stop and the nudges name the same dishes; `rerollToday`.
- `coach/nextStop.ts`: `coachPrefs`, `fixedStops`, `stopDish`, `nudgeWords`, `cookStop`,
  `logStop`.
- `reminders/reminders.ts`: `syncReminders` takes a `nudge` for each meal reminder and
  returns the next one. `reminders/coachNudgePrefs.ts`: the switch and the next nudge.
  `reminders/index.ts`: builds the day, reschedules on coach and plan changes, opens
  `/stop` on tap, `setCoachNudges`, `turnOnCoachNudges`.
- Screens: `screens/coach/StopScreen.tsx` (route `/stop`), `components/ProteinLanding.tsx`
  (the bar, shared with Talk to log), the path card's tappable stops, planned tags and
  Nudge me, and the Settings switch.
- Events: `coach_nudge_scheduled` (count), `coach_nudges_set` (on, from),
  `coach_stop_opened` (slot, from), `coach_stop_logged` (slot, planned), and
  `reminder_opened` with kind `coach`. Migration
  `20261228000100_stage35_coach_nudge_events.sql` only adds the names.
- Tests: `tests/core/coachNudges.test.ts`, `tests/core/coachNudgeWords.test.ts`,
  `tests/ui/stop.test.tsx`, and additions to the `reminders`, `coach` and `settings`
  tests.

## To try it

- Nudges need the phone app with notifications (the development build from Stage 34, or
  any build after it). Turn on Meal reminder, open the coach, tap Plan my day, then
  Nudge me at each stop. Settings shows the next nudge's exact words.
- The web link shows the next stop: coach, Plan my day, tap a stop.
- Server: apply migration `20261228000100_stage35_coach_nudge_events.sql` (no new Edge
  Function; nudges are built on the phone).
