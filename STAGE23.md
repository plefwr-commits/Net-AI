# Net AI: Stage 23, the good morning check-in

Every earlier rule still applies (SPEC.md through STAGE22.md). Food never changes
with the kind of day: a rest day keeps the full protein target, and nothing says eat less.

## When

- **The morning moment** (first open between 4am and 11am, as in Stage 2) is now
  yesterday's line plus **"How did you sleep?"** with five moods: Rough, Meh, Okay,
  Good, Amazing (each with its own sky). Picking one opens the rest of the check-in.
  "Not now" closes it.
- **Home** asks "How did you sleep?" with the same moods until 8pm on any day without a
  check-in, so a later first open still gets it.

## The check-in (`/checkin`)

1. **How many hours?** A big number with half-hour steps, and twelve moons that fill as
   hours are added (tap one to jump). The sweet spot for your age glows (7 to 9 hours
   for adults, 8 to 10 under 18, 7 to 8 from 65) and a line reacts: short night, just
   under, right in the sweet spot, or a big recharge.
2. **Your charge**: a battery fills and counts up (hours count for 70, how it felt for
   30; a very long night doesn't add more), then the tier stamps in with a buzz: Fully
   charged, Charged up, Half charged, Running low. Good nights in a row show as a
   streak, and the week's average once there are three check-ins.
3. **Pick your day**: Full day (recommended most days), Light day or Rest day. Light is
   recommended when the charge is under 65 or after three workout days in a row; rest
   when it's under 40. The picked card shows its mission:
   - Steps: full day 10,000 (9,000 from 50, 7,500 from 65, 12,000 under 18, 8,000 when
     pregnant or breastfeeding); light day 70% of that; rest day 45% (at least 3,000).
   - Moving: full day 30 min Power Up (60 under 18, 20 easy when pregnant or
     breastfeeding); light day 15 min easy movement; rest day 10 min stretch.
   - Protein: the usual target, every day.
   - Lights out tonight: so the ideal sleep ends at this morning's wake time.
4. **Your day is set!** with confetti. Then "Let's go" (Home) or "Log breakfast".

## Today's mission on Home

Above Cook this: "Today's mission: Full day" with steps (tap when you hit them), minutes
moving and protein, each filling from what's logged, "2 of 3", and tonight's lights-out
time. All three: "Mission complete!" with confetti and a sound.

Kept on the phone per user (`checkin/dayCheckin.ts`, 60 days), erased with the account.
Events `day_checkin_done` and `day_mission_done` (migration
`20261217000100_stage23_checkin_events.sql`, applied live).
Tests: `tests/core/dayCheckin.test.ts`, `tests/ui/dayCheckin.test.tsx`, and the morning
check-in cases in `tests/ui/home.test.tsx`.
