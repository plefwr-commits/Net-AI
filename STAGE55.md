# Net AI: Stage 55, welcome back

Every earlier rule still applies (SPEC.md through STAGE54.md).

People drift off. Before this stage, someone who stopped for a few days came back to a
dim flame, and after a week the meal reminders went quiet for good. Now coming back is
its own moment: the flame relights, nothing they earned is gone, and a short comeback
run gives them a quick win to finish. This stage comes in two parts. Part 1 is the
welcome and the comeback run on Home. Part 2 is the come-back notes on the phone.

## Part 1: the welcome and the comeback run

### Who counts as back

- **Away**: no meal for at least **3 whole app days** (the day starts at 2am), and none
  yet today. Two missed days already end a streak; three is when it's worth a welcome.
- **The comeback run** starts on the first day back with a meal. A meal on **3
  different days inside 7 app days** (counting the first day back) finishes it.
- A finished run is worth **+50 XP** and a step toward the new **Bounce back** badge
  (bronze 1 run, silver 3, gold 6). The badge grid is now 3 by 3.
- Time away again starts a new comeback. A run that can't finish just ends. Nothing is
  ever taken away.
- Runs are worked out from the days with a meal, so the XP, the badge and the card are
  the same on every phone. Past comebacks count too, so someone who came back before
  this stage may see the badge (and the XP) the first time they open it.
- It never rewards being away: the days away earn nothing, and logging them would have
  earned more XP (at least 30 a day) than a finished run.
- Nothing during the first week (Stage 54 has its own catch-up when someone is away).

### The welcome (full screen, once per comeback)

The screen dims on a cold ember that glows twice while gold sparks drift up off it.
Then it catches: the flame springs up with a haptic, a gold ring bursts out and
confetti flies. Then:

- "Good to see you, Sam!" and "Your level, badges, cookbook and best streak are all
  still here.", with chips for what's still theirs (level, best streak, badges).
- What the comeback run is worth ("Log a meal on 3 days this week for a comeback run
  worth +50 XP.").
- **Light it up** opens the quick-log menu; **Look around first** closes it.
- Someone who logged before opening the app (a widget, Siri or the watch) sees "Day 1
  is done" and a single "Let's go".

It plays once per comeback (kept on this phone), and comes before the open's moment
(the morning check-in, a milestone or the weekly recap), which follows when it closes.
It only plays from real data (the open's request is back), never from a stale cache.
No sound (sounds are for logs and wins). With Reduce Motion the flame is simply lit.

The words never count the days away and never say what was missed.

### The comeback card

While someone is away or on a run, **Comeback run** leads the Now feed (after the
first-week card, which never shows at the same time):

- A three-day track: filled days burn as little flames, the next day glows gold and
  breathes until today has a meal, the last waits in glass. A "+50 XP" pill.
- Away: "Welcome back, Sam!" and a **Log a meal** button (the quick-log menu).
- On a run: "Comeback day 2 of 3", and "2 more days with a meal by Saturday for +50
  XP." Once today has a meal: "Today counts. See you tomorrow." On the run's last day:
  "Log a meal today to finish it for +50 XP."
- Done: "Comeback complete" for the rest of that day.

### The finish

Finishing drops a "Comeback complete, Sam!" card with confetti ("+50 XP for coming
back and keeping at it."), once, ahead of a level-up or the Bounce back badge it may
bring. The +50 XP floats up off the rings like any other XP.

### Kept on the phone

`net-ai/comeback/v1/<user>`: the comebacks already welcomed and celebrated (the last
12 of each, by the last day with a meal before the time away). Read at app start.
Sign out and Delete account clear it like every other phone-only store.

### Events

`comeback_welcomed` (`days_away`, capped at 60, and `logged`: a meal was already
logged that day) and `comeback_done`. Migration `20270107000100_stage55_comeback.sql`
adds them (and Part 2's `comeback_notes_set`) to the events check.

### Testing on a phone

1. Use an account that has logged before, and don't log for 3 days (or change the
   phone's date ahead 4 days, after 2am, and open the app).
2. The welcome plays: the ember sparks, the flame catches, then "Good to see you".
3. Tap **Light it up** and log something. Home's first card is "Comeback day 1 of 3"
   with "Today counts".
4. Log on two more days within the week (move the date ahead a day at a time). On the
   third, "Comeback complete" drops in and the XP jumps by 50. On the first finish,
   the bronze Bounce back badge follows. Progress shows it in the badge grid.

### Tests

- `tests/core/comeback.test.ts`: away after 3 days and not 2, runs finishing inside
  the window, a run stopping where the next comeback starts, XP and the badge count,
  today's view, days after today, welcome and finish once, the stored record.
- `tests/core/badges.test.ts`: Bounce back counts finished runs.
- `tests/ui/comeback.test.tsx`: the welcome with what's kept, opening the quick-log
  menu, once per comeback, ahead of the open's moment, the card while away and on a
  run, today counts, logged before opening, the finish, never in the first week,
  Reduce Motion, Spanish.
- `tests/db/stage55.test.ts`: the new events are allowed.
