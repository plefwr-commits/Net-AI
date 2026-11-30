# Net AI: Stage 2, the habit layer

Every Stage 1 rule, design token and copy rule (SPEC.md) still applies unless this
file changes it. SPEC.md has been updated where this file changes a Stage 1 rule.

Already built in Stage 1, not rebuilt: streak, weekly streak freeze, milestones,
protein win, weekly recap, under-fueled nudge.

## Rules for everything in Stage 2

- Never reward eating less. Nothing may praise, reward or highlight eating less,
  being under the max, a calorie deficit or weight lost. Positive lines come only
  from logging, protein, swaps and streaks.
- Banned words in copy: "goal", "left", "remaining", "budget". Use "target
  weight" and "arrives around".
- No new Claude calls. Everything here is computed by our own code from the
  user's real data.
- No new server requests per screen. Check-in, coach and reminder slots are
  computed on the device from the existing Home snapshot.
- Time: every "per day" rule uses the device's local time, and the app day starts
  at 2am. A time zone change never creates a second check-in or coach line in the
  same app day.
- Motion: every animation respects the phone's Reduce Motion setting (show the
  final state instantly).
- Hidden for safety: users under 18, and pregnant or breastfeeding users, never
  see the Pace Dial, target weight or anything that changes their max. Their max
  stays exactly as in Stage 1.

## 1. Pace Dial

Adds a target weight and a pace that set the daily max.

Who sees it: Lose and Gain users only. Never Maintain, under-18, pregnant or
breastfeeding users.

Data: profiles gets target_weight_kg (null until set), pace (relaxed | steady |
fast, default steady), pace_card_dismissed (bool).

Target weight limits:
- Lose: below current weight, and BMI 18.5 or higher for their height.
- Gain: above current weight, and BMI 30 or lower.
- Outside the limits: "Pick a target between X and Y", in the user's units. The
  save button stays disabled until it's in range.

Pace (daily calories compared with Maintain):

|      | Relaxed | Steady | Fast |
| ---- | ------- | ------ | ---- |
| Lose | -250    | -400   | -600 |
| Gain | +200    | +300   | +450 |

- Lose is also capped so planned loss is never more than 1% of body weight per
  week (7,700 kcal per kg).
- The safe floor always wins. If the floor or the cap makes two or more paces give
  the same max, they show the same number and the line: "Your safe floor sets the
  pace here."

Where it lives:
- Settings, under "Plan".
- A one-time card on Home after the user's 3rd day with a log: "Set your target
  weight and pace." Dismissed means gone for good.

The dial:
- Enter a target weight, then drag between Relaxed, Steady and Fast. Light haptic
  tick on each position.
- As they drag, the max number and the "Arrives around" window roll smoothly to
  the new values (numbers count, they don't jump).
- The date is always a window, never a day: "Arrives around mid-March". Small text
  below: "Estimate. Real progress is rarely a straight line."
- Steady has a soft mint glow and the label "Recommended". Fast never glows and
  gets no celebration, sound or extra haptic.
- One amber button: "Save my plan". Saving recalculates the max and protein target
  everywhere, starting today; Home updates without a reload.
- Saving a new weight in Settings recalculates the window.

Target reached:
- When a saved weight reaches the target (Lose: at or below; Gain: at or above),
  switch the user to Maintain, hide the dial, and show one calm line once:
  "You're at your target weight. Your max now holds you here."
- No confetti, sound, haptic, streak or points. Settings lets them set a new
  target.

Done when: every pace is correct for Lose and Gain; the 1% cap and the floor both
hold; the same-max line shows when paces flatten; out-of-range targets are
rejected in both directions; hidden users never see the dial; the window updates
live while dragging; target reached switches to Maintain with no celebration.

## 2. Morning check-in

When: the first app open between 4am and 11am, once per app day. Never on the day
the user signed up. If the first open is after 11am, no check-in that day.

Order of full-screen moments: milestone, weekly recap, check-in, protein win.
Only one per open; if something higher takes the slot, that morning's check-in is
skipped and doesn't come back later.

Readable in under 20 seconds. Three parts, appearing in sequence (about 150ms
apart):

a) Yesterday in one line. The first rule that applies:
- Under-fueled yesterday (Stage 1 definition): "Yesterday ran light. A
  protein-rich breakfast would help." This replaces the Stage 1 "Yesterday"
  nudge, so it never shows twice.
- Protein target hit: "Yesterday: protein hit, 142g."
- At least one meal logged: "Yesterday: 3 meals logged. Streak at 12."
- Nothing logged: "New day, fresh start."

b) Today: the max (or target, for Gain) and the protein target, with the streak
flame and its count.

c) One amber button: "Log breakfast" (opens Log food). A text link "Not now"
closes it.

Never mention: calories under the max, weight, or anything missed.

Done when: it shows once per app day in the right window; never on signup day;
respects the moment order; picks the right line in every case; the Yesterday
nudge never appears twice.

## 3. Coach

One short line on Home under the orb. Chosen at the first open of the app day and
stays the same all day.

- Fixed templates filled in by our own code from the user's real logs. No Claude
  calls.
- Small source line underneath, for example "From your last 5 days."
- No line at all until the user has at least 3 days with logs.
- Never the same template two days in a row.
- If no template qualifies today, show nothing (never a filler line).

| Key | Line | Shows only if |
| --- | --- | --- |
| protein_days | "You hit protein {n} of the last {d} days." | n >= 2 |
| best_protein_meal | "Your strongest protein meal this week: {meal}, {g}g." | 5+ meals this week |
| lunch_rhythm | "You usually log lunch around {time}. Nice rhythm." | lunch logged in the same 2-hour window on 4 of the last 7 days |
| swaps | "{n} swaps made so far. Every one counted." | n >= 1 |
| streak | "{n} days logged in a row. Keep it lit." | n >= 3 |
| protein_breakfast | "Breakfast with 25g+ protein showed up {n} times this week." | n >= 2 |
| total_meals | "You've logged {n} meals in total." | n >= 10 |
| top_protein_food | "Most of your protein comes from {food}. Solid pick." | 10+ meals logged and that food on 3+ days |

Pick order: among the templates that qualify, choose the one shown least recently
(never yesterday's).

Never: calories under the max, weight, comparisons with other people, or negatives
("you missed", "you only").

Done when: every line shown is true for the user's data at that moment; the source
line matches; the 3-day minimum, data minimums and no-repeat rules hold; no
template can produce a banned word.

## 4. Meal reminders (changes the Stage 1 rule)

- Up to 2 reminders per day instead of 1.
- Meal slot: a 2-hour window where the user logged on at least 4 of the last 7
  days. Use the 2 slots with the most logs, at least 3 hours apart. If the top two
  overlap, use the best slot and the next one that's 3+ hours away.
- Until there's enough data, use the single Stage 1 default (12:30pm).
- Each reminder fires at the start of its window and is cancelled if the user has
  already logged a meal in that window that day (how this is read: see
  Decisions).
- Kept from Stage 1: never mention calories; ask for permission after the first
  logged meal; stop after 7 days without an app open; rotate copy.
- Settings: a main on/off toggle, plus one toggle per slot showing its time
  ("Lunch, around 12:30pm").

Done when: slots are detected correctly from logs; never more than 2 reminders a
day; slots are always 3+ hours apart; a log in the window cancels its reminder;
the toggles work.

## Analytics (new events)

pace_card_shown, pace_card_dismissed, pace_set (pace), pace_changed (from, to),
target_weight_set, target_weight_rejected, target_reached, checkin_shown (line
type), checkin_log_tapped, checkin_dismissed, coach_line_shown (template key),
reminder_slot_detected.

## Database changes

- profiles: add target_weight_kg, pace, pace_card_dismissed (plus a check that a
  set target is inside the limits for the current goal, weight and height).
- moments_seen: add kind checkin.
- New table coach_shown: user_id, date, template_key. Primary key (user_id, date).
- Reminder slots are computed on the device. No new table.

## Build order

1. Database changes.
2. Pace Dial, then Morning check-in, then Coach, then Meal reminders.
3. After each part, run ALL tests (Stage 1 and Stage 2) and check its "Done when"
   list.

The Stage 1 screens are built first, because Stage 2 lives inside Home and
Settings.

## Later (do not build)

Workout burn, Meal ideas deck, activity level picker, Near Me.

## Decisions (approved: "do whatever's best for the app")

- The 2am app day applies to every per-day rule, Stage 1 included.
- Time zone guard: a check-in or coach line only appears when the app day is later
  than the newest one already recorded, so flying west can't replay a morning.
- Check-in: consumed by the first open of the app day between 4am and 11am, shown
  or not. The signup day is the app day Setup finished.
- Slot reminders: a meal logged in the 2 hours before a slot's window starts (or
  inside it) cancels that slot's reminder for the day. The single 12:30pm default
  keeps the Stage 1 rule: any meal logged that day before it cancels it.
- Slot windows start on the half hour. Slots are ranked by days with a log, then
  by number of logs, then earliest. Spacing is measured between window starts.
- Slot names by window start: Breakfast before 10:30am, Lunch 10:30am to 2:59pm,
  Dinner 5pm to 9:59pm, otherwise Snack. Per-slot toggles are stored on the device,
  keyed by slot name (a second slot with the same name, such as two snacks, is
  "snack-2"). All slot toggles off means no reminders, not the 12:30pm default.
- Slots are found from the last 7 full app days (not today), from Home's meals
  plus meals still waiting to send. The last slots found are kept on the device,
  so a cold start before Home's data loads keeps the same reminder times.
  reminder_slot_detected (count, slot names, window starts) fires when a new,
  non-empty set of slots is found.
- "Most of your protein comes from {food}" means the biggest single source, over
  the last 30 days, matched by food name ignoring case.
- No valid target range (Lose with BMI already under 18.5, Gain over 30): no dial,
  and one neutral line in Settings. When the floor leaves under 100 kcal a day of
  planned change, no date is shown, only the floor line.
- Coach definitions: "this week" is Monday to today; breakfast is a meal logged
  4:00 to 10:59am; lunch is 11:00am to 2:59pm; protein_days counts up to 7 days
  before today using actual protein; lunch_rhythm shows the median lunch time
  rounded to 15 minutes; streak uses the unbroken run of logged days.
- Coach source lines: "From your last {d} days.", "From this week's meals.",
  "From your last 7 days.", "From all your swaps.", "From your logging streak.",
  "From this week's breakfasts.", "From everything you've logged.", "From your
  last 30 days."
- Target reached: the line shows in Settings at the save that reaches it; the
  goal becomes Maintain and the target is cleared.
- Turning pregnancy on clears the target and sets pace back to Steady.
