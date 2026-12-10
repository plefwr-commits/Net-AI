# Net AI: Stage 54, the first week

Every earlier rule still applies (SPEC.md through STAGE50.md).

A new account doesn't get the whole app at once. Day 1 is the basics, and one new thing
opens every day for a week, so every day has a reason to come back:

| Day | What opens |
| --- | --- |
| 1 | Logging, the protein ring, the streak and levels (a first win on day one) |
| 2 | Quests and this week's challenge |
| 3 | Ask Coach (the coach button on Home) |
| 4 | Craving Flip, Power Up and the health score |
| 5 | Cook this and the plant garden (the garden strip under the rings, too) |
| 6 | Food and feel, crews and the muscle streak |
| 7 | Seasons and Week Wrapped, and the first week is done |

Nothing that looks after someone ever waits: the morning check-in, recovery days, the
gentle safety net, numbers-off mode, the GLP-1 and cycle companions, the hunger check,
the under-fueled nudge and the coach's line are there from day 1. Someone invited to a
crew keeps the crew card the moment they join.

## On Home

- **Your first week** leads the Now feed for days 1 to 7: a seven-day track where open
  days glow lime with what they opened, today glows gold and breathes, and the days to
  come wait behind a lock. Under it, what opens next ("Tomorrow: Quests").
- **Can't wait? Open it now** opens the next thing a day early, one a day. It gets its
  own celebration, and the next one waits for tomorrow.
- **Open everything now** ends the first week on the spot.
- **The unlock**: when a new day's thing opens, the screen dims, a gold vault rocks a few
  times, then pops open with a haptic and a chime. The lock turns into what opened, gold
  rays turn behind it and confetti flies. Then what it is and a button straight to it.
  Several at once (back after a few days away) are listed together. It waits for the
  day's full-screen moment (like the morning check-in), and the level-up and badge cards
  wait for it.
- **Day 7** is a trophy: "You did your first week", with how many days they showed up
  when it's 3 or more.
- With Reduce Motion the track and the vault are simply there, already open.

## Reminders

With meal reminders on, the first meal reminder on each unlock day says what opens
("New today: Quests"). It goes ahead of a coach nudge that day, it's not counted as a
nudge, and tapping it opens Home, where the unlock plays. Something opened early isn't
announced again.

## Who gets it

- It starts when setup's reveal shows. Setup only runs for a new profile, so nobody who
  set up before Stage 54 is affected: **no record means everything is open.**
- Kept on this phone for each account (`net-ai/first-week/v1/<user>`), read at app start
  so a card never flashes in and out. Signing in on a new phone opens everything.
- A guest's first week moves with them to the account they join, unless that account was
  set up before the guest's week started (someone who already knows the app).
- A first week nobody came back for ends quietly after day 10: everything open, nothing
  to celebrate.
- Sign out and Delete account clear it like every other phone-only store.

## Events

`first_week_started`, `first_week_unlocked` (`key`, `early`), `first_week_done`
(`early`: how many opened early) and `first_week_skipped` (`day`). Migration
`20270103000100_stage54_first_week.sql` adds them to the events check. Nothing else is
stored on the server.

## Testing on a phone

1. Delete the account (Settings) or sign out, and go through setup again.
2. Home shows "Your first week", day 1 of 7, with no coach button, quests, Craving Flip,
   Cook this or garden.
3. Tap **Can't wait? Open it now**: the vault opens on Quests, and Quests appear on Home.
   The link is gone until tomorrow.
4. To see a day's unlock without waiting, change the phone's date ahead a day or two
   (after 2am) and open the app. Back several days, the unlocks are listed together.
5. **Open everything now** brings everything back at once.

## Tests

- `tests/core/firstWeek.test.ts`: the schedule, early opens, celebrations, day 7, the
  quiet end after day 10, open everything, time-zone safety, the stored record.
- `tests/ui/firstWeek.test.tsx`: Home on days 1, 3, 4 and 7, opening early, opening
  everything, Reduce Motion, setup starting day 1 once, and a guest's week moving.
- `tests/app/reminders.test.ts`: the unlock-day reminder words, ahead of the coach, and
  none once opened early.
- `tests/core/feedOrder.test.ts`: the first-week card leads the feed.
