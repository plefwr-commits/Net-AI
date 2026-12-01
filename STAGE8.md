# Net AI: Stage 8, a real app shell

Every earlier rule still applies (SPEC.md through STAGE7.md). Nothing rewards eating
less; no new AI calls; no new request per screen.

## 1. Tab bar and the "+"

- The app now has a bottom tab bar: Today, Progress, a raised glowing "+", Ideas and
  You (Settings). The routes keep their paths (/home, /progress, /ideas, /settings) in
  an (tabs) group; Log food, Log a workout, Swap It, the Plan editor, sign-in and Setup
  stay stack screens that slide over the tabs.
- The "+" opens a quick-log menu, not a screen: Snap a meal, Search food, Scan a
  barcode, Log a workout, Swap a craving, as big tiles that pop in one after another
  (all at once with Reduce Motion).
- Home got shorter: its Log food / Swap It buttons, the Meal ideas card and the
  Settings gear are gone (the "+", the Ideas tab and the You tab do those jobs). What
  fits next? stays Home's one amber button.
- In a tab, screens drop their Back links and leave the bottom edge to the tab bar.
- After logging a meal idea, the deck goes to Today (router.navigate).

## 2. Evening streak saver

- One kind local reminder at 8pm on a day a streak of 2+ days is lit and nothing
  is logged yet: "Your 6-day streak is still lit. One log keeps it going." or
  "6 days in a row. Log anything tonight to make it 7." (rotated by day; never about
  calories, never about losing anything).
- Today's while today is empty (and it's before 8pm). Once today is logged it moves
  to tomorrow, so it still comes if the app isn't opened tomorrow. A log cancels it
  (every log resyncs reminders). Never on an empty day after 8pm.
- It rides the Meal reminder switch and the phone's permission, like the others.
- Never more than 2 a day: on the saver's day only the first meal reminder before
  6pm stays.
- The streak comes from Home's days plus the meals still waiting to send (no new
  request). While they load on a cold start, a saver already set stays.
- The id carries the day and the streak ("net-ai-reminder-2026-12-02-streak-6"), so a
  changed streak reschedules it. Tapping it opens Log food, like the others;
  `reminder_scheduled` gets `streakDays` when one is set and `reminder_opened` gets
  `kind: 'streak'` (no new event names, no migration).

## 3. Add a forgotten meal to an earlier day

- A day sheet for one of the 6 days before today (from this week's day orbs) has a
  quiet "Add a meal to Saturday" button (not amber: Home keeps one). Today's sheet
  doesn't (today uses the +); future days don't either.
- It opens Log food with `?day=`: "Add to Saturday", a line saying that day's orb and
  the streak catch up, and "Which meal?" (Breakfast, Lunch, Dinner, Snack; Lunch to
  start). It starts on Search (a forgotten meal is rarely still on the plate), and
  Your usuals work in one tap. The confirm step says "Adding to Saturday's dinner".
- The meal is saved at a usual time for the meal picked, in that day's local time
  (8am, 12:30pm, 3:30pm, 6:30pm), so it lands on that day for every total, the
  streak (a forgotten day no longer breaks it), the orbs, XP, badges and the week's
  challenge. Today's quests and today's numbers don't change.
- Back on Today, that day's sheet opens again with the new meal marked "Just added",
  with the log haptic and sound (no ripple on today's orb: today didn't change). A
  level-up, badge or week card it earns waits until the sheet is closed.
- `meal_logged` gets `earlierDay: true`. Anything that isn't one of those 6 days
  (today, older, future, a bad date) is the normal Log food. The server already
  takes a meal at an earlier time (it only refuses one more than a day ahead).
