# Net AI: Stage 56, streak freezes you earn

Every earlier rule still applies (SPEC.md through STAGE55.md).

Before this stage, a streak freeze was a silent rule: one a week, used without anyone
seeing it. Now freezes are something people earn, can see and keep. They show up as ice
crystals next to the flame, earning one is a win, and a freeze that saves the streak
gets its own moment the next time the app opens.

## The rules

- Everyone starts with **1 freeze**. Every **5 days in a row** earns another (on the
  5th, 10th, 15th day and so on), up to **3 held** at once. A day that would earn one
  while 3 are held earns nothing extra.
- A **quiet day** (no meal logged, and not today) uses one, so the streak keeps going.
  The frozen day keeps the streak alive but doesn't add 1 to it.
- **Two quiet days in a row end the streak**, and no freeze is spent on them: a freeze
  is only used when it actually saves the streak.
- Freezes only cover a streak of at least 2 days.
- Freezes carry over when a streak ends. They never expire and are never sold.
- Today never uses a freeze: the day isn't over yet.
- It's all worked out from the days with a meal, so every phone shows the same
  freezes. The `streak_freezes` table on the server still records one row per week for
  analytics. Nothing about it depends on how much was eaten.

This replaces SPEC.md's old "1 freeze per week" rule. People who already had a streak
get their freezes worked out from their past days, so a long streak may open with 2 or
3 held.

## On Home

### The crystals

The streak tile shows three little ice crystals under the flame: held ones are solid
ice with a shine, the next one fills with ice from the bottom a day at a time (1 of 5,
2 of 5...), the rest wait as glass outlines. A crystal that's just been earned pops in
with a spring and a small burst. Tapping the tile opens the freezes sheet.

The tile reads "3 days. 1 of 3 streak freezes" to a screen reader (and "Freeze used"
in between on the day after one was used).

### A freeze earned

On the day a freeze is earned, a toast drops in ("Freeze earned, Sam!" / "5 days in a
row. You have 2 of 3, so a quiet day won't break your streak.") with a snowflake and
the badge sound, once (kept on the phone). It comes after a comeback finish and ahead
of a level-up.

### A freeze that saved the streak

The next time the app opens after a freeze was used (within 2 days, while the streak is
still going), a full-screen moment plays, once per freeze:

- A ring of frost closes in around the flame, ice spikes grow on it, and the flame
  chills under a sheet of ice with a "Yesterday" chip.
- Then the ice shatters: shards fly out, the flame flares back up, a haptic, confetti.
- "Freeze used" / "Your 5-day streak is safe, Sam!" / "A freeze covered yesterday. Log
  a meal today to keep it going." (Or the weekday it covered, if a meal came in since.
  Or "A freeze covered your quiet day, and today already counts." when today has a
  meal.)
- The crystals still held ("1 more freeze ready for next time"), which open the sheet.
- **Keep it going** (the quick-log menu) and **Later**, or a single **Nice!** when
  today already has a meal.

It comes after the welcome back (Stage 55) and ahead of the open's moment (the morning
check-in, a milestone or the weekly recap), which follows when it closes. No sound.
With Reduce Motion the flame is simply lit, with the words.

The words say "quiet day", never "missed", and never count anything against anyone.

## The freezes sheet

Route `/freezes` (slides up), from the streak tile on Home, the streak on Progress, or
the crystals in the saved moment:

- The flame in a ring of frost, the streak, the three crystals big (the next one fills
  up as the sheet opens), "You have 1 of 3".
- "2 more days in a row earn your next freeze" with a row of 5 day dots (or "All 3
  held. Your streak is covered.").
- How often freezes have saved the streak.
- How freezes work: a quiet day uses one, every 5 days in a row earns one, hold up to
  3 (never expire, never sold), and why two quiet days in a row end a streak.
- **Log a meal** when today has none yet (the one amber button), and **Close**.

Progress's streak stat also shows the crystals and opens the sheet.

## Kept on the phone

`net-ai/freezes/v1/<user>`: the freezes already celebrated (by the day earned) and the
saved moments already shown (by the day covered), the last 12 of each. Read at app
start. Sign out and Delete account clear it.

## Events

`freeze_earned` (`held`), `freeze_saved_shown` (`streak`, `held`) and `freezes_opened`
(`from`: home, progress or saved). Migration `20270108000100_stage56_freezes.sql` adds
them to the events check.

## Testing on a phone

1. Log a meal 5 days in a row (or log today, then move the phone's date ahead a day at
   a time, after 2am, logging each day). On the 5th day, "Freeze earned!" drops in and
   the streak tile shows 2 solid crystals.
2. Tap the streak tile: the sheet slides up with the crystals and how freezes work.
3. Don't log for one day, then open the app the next day (or move the date ahead 2
   days). The frost closes around the flame, shatters, and "Your 5-day streak is safe"
   shows. Tap **Keep it going** to log.
4. Open the app again: the moment doesn't repeat, and the tile shows 1 crystal.
5. Skip two days in a row instead: the streak starts over and the freeze is still
   there.

## Tests

- `tests/core/streak.test.ts`: starting with 1, earning on every 5th day, holding up
  to 3, a quiet day using one, no freeze on two quiet days in a row (and none spent),
  freezes kept across streaks, the days to the next one.
- `tests/core/freezes.test.ts`: the kept record, earned and saved once each, the
  2-day window.
- `tests/ui/freezes.test.tsx`: the crystals in the tile, the earned toast once, the
  saved moment ahead of the open's moment and opening logging, once per freeze, today
  already counts, a weekday when a meal came in since, two quiet days, the sheet from
  the moment, Reduce Motion, the frost with the day it covered in full motion, Spanish,
  the sheet with days to the next one and full.
- `tests/ui/home.test.tsx` and `tests/ui/progress.test.tsx`: the streak opens the
  sheet.
- `tests/db/stage56.test.ts`: the new events are allowed.
