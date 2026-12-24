# Net AI: Stage 19, the daily recap

Every earlier rule still applies (SPEC.md through STAGE18.md).

Every day gets a score out of 100, a tier and a replay worth watching.

## The score (`core/dayScore.ts`)

Points only ever come from doing things. Eating less never scores more.

| Part | Points | How |
| --- | --- | --- |
| Protein | 40 | Share of the protein target, up to the target |
| Logged | 20 | 1 meal 8, 2 meals 14, 3 or more 20 |
| Fueled | 15 | Eating at least the safe floor earns all 15 (less earns a share; more never adds) |
| Moved | 15 | Any Power Up earns half; 28 minutes or more earns all 15 |
| Plants | 10 | Different plants eaten, 5 for all of it (until Dec 24: the day's quests) |

Tiers: Fresh start (0), Warm-up day (1+), Solid day (40+), Strong day (60+), On fire
(75+), Legendary day (90+). "New best day!" when a day beats every day with meals in
the 30 before it. The boost is the part with the most points still open: "Still time
today" for today, "Tomorrow's boost" for a past day. Calories are never shown.

## The recap (`/recap?date=`)

1. The score counts up as the ring fills, in the tier's colors.
2. The tier stamps in (big to normal, with a buzz and a sound; "On fire" and up get
   confetti and the level-up sound).
3. "How you scored": each part's bar fills, one after another, gold when full.
4. Highlights: protein of target, meals, the top-protein meal, Power Up minutes,
   quests, flips and the streak.
5. The boost card. "Day before" and "Next day" step through the last 30 days, and each
   day replays its reveal. With Reduce Motion everything shows at once.

## Where

- **Home**: a day score card above today's quests. Before noon, if yesterday had meals
  and today has none yet, it's "Yesterday's recap"; once today has a meal, it's today's
  score, live. Tap for the recap.
- **A day's sheet** (the week orbs): "See your recap" on any day with meals.

Nothing new is stored: the recap is worked out from the same data as Home.
Tests: `tests/core/dayScore.test.ts`, `tests/ui/dayRecap.test.tsx`.
