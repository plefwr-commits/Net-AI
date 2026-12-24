# Net AI: Stage 6, motion, quests and collections

Every earlier rule still applies (SPEC.md through STAGE5.md). Nothing rewards eating
less; no new AI calls; no new request per screen.

## 1. Smoother navigation

- The root layout is a native stack instead of a bare Slot: screens slide in from the
  right (and swipe back on iOS); Log food, Log a workout, Meal ideas and Swap It come
  up from the bottom; arriving at Home fades.
- Home stays mounted under the screens it opens. While covered it stops its one-second
  clock and the liquid orb's wave and bubbles, and picks up again when you return.
- Pull down on Home to refresh: unsent changes are sent first, then the one request.
- SVG gradients get an id per instance (useSvgId): on web, two mounted copies of the
  same component (Home under Settings' preview) would otherwise lose their gradients.

## 2. Today's quests

**Changed (Dec 24):** one thing a day, Today's gift, took their place. See REWARDS.md.

- Home has "Today's quests": three small things to do today, one from each group,
  picked by the date (the same all day, different day to day):
  - logging: log something before 11am, log 2 meals, or log 3 meals;
  - protein: reach the protein target, get half of it by 2pm, or have a meal with
    30g of protein;
  - variety: make a swap, log a workout, or log a meal idea.
- Each row has a check and a bar that fills as it gets closer ("62 of 112g", "2 of 3").
  A quest that ticks off pops with a haptic; all three turn the card gold with
  confetti (not with Reduce Motion) and "All three done. What a day." Days this week
  with all three done get a gold dot under their day orb.
- Worked out from the day's own meals and workouts on the phone (no table, no request).
  Quests give no XP, on purpose: XP comes from all-time totals and must never move
  for days the phone no longer has meals for.
- The first look at a day (from loaded data) is the baseline, so opening the app never
  replays quests already done.
- Analytics: quest_done (quest), quests_all_done.

## 3. Badges, flames and unlockable looks

- Badges, each with three tiers (drawn orange, aqua and gold; named Bronze, Silver,
  Gold), from all-time day totals:
  - Logger: log on 7 / 30 / 100 days; Meal master: 25 / 100 / 500 meals;
  - Protein pro: reach your protein on 5 / 25 / 100 days; Protein peak: a 100 / 150 /
    200g protein day;
  - Swapper: 1 / 10 / 50 swaps; On fire: a 7 / 30 / 100-day best streak;
  - Early bird: first log before 9am on 5 / 20 / 60 days.
  Calories never count. A tier once shown stays earned (the phone keeps the best tier
  per user), so a higher protein target never takes one away.
- Your progress shows the whole collection: earned badges in their tier's color, the
  rest locked, each with a bar toward its next tier ("12 of 30").
- A new tier is celebrated once with the celebration card (after any level-up, and
  never over a full-screen moment). The first time a phone sees a user's badges they
  are recorded quietly.
- The streak flame heats up: from 7 days it burns bigger with a glow; from 30 days it
  goes blue-hot.
- Two looks unlock by level: Aurora (lime to aqua) at Level 4 and Electric (blue to
  mint) at Level 7. Until then their swatches show a lock and the level; reaching it
  says so on the level-up card.
- Analytics: badge_earned (badge, tier).
