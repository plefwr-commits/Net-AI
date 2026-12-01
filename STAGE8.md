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

Written when this part starts.

## 3. Log an earlier day

Written when this part starts.
