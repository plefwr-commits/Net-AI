# Net AI: Stage 28, Seasons

**Changed (Dec 24):** seasons, their points and their trophies are the same, but the twelve tiers, stickers and
ranks are gone from view, and the season is part of the Rewards page (`/season` goes there). See REWARDS.md.

Every earlier rule still applies (SPEC.md through STAGE27.md). Points only ever come from
doing things (logging, protein, Power Ups, flips, cooking); nothing rewards eating less.
Never calories or weight. No new requests: everything is built on the phone from Home's data.

A new **season** every 4 weeks, each with its own theme and a 12-tier reward track
(`core/seasons.ts`, `seasons/seasonState.ts`, `screens/seasons/SeasonScreen.tsx`, route `/season`).

- **Seasons**: 28 days, numbered from Monday 2026-01-05. The themes take turns:
  Protein Power, Move Mode, Chef Season, Flip Fest, Early Bird Season, Streak Summit.
- **Points**: the everyday XP for each day in the season (log a day +20, each meal +10 up to
  6, every 5g of protein +1, each flip +25), each Power Up +15 (2 a day), plus the theme's
  bonus:
  | Theme | Bonus |
  | --- | --- |
  | Protein Power | +30 for each protein-target day |
  | Move Mode | +25 for each Power Up (2 a day) |
  | Chef Season | +25 for each recipe cooked (meal from an idea, 2 a day) |
  | Flip Fest | +25 for each craving flipped |
  | Early Bird Season | +25 for each day with a log before 9am |
  | Streak Summit | +20 for each logged day after a logged day |
- **Tiers**: 150 points each, 12 in all. Ranks: Rookie (1+), Contender (4+), Pro (8+),
  Season Champion (12). Each tier unlocks a sticker; tiers 4, 8 and 12 are the **bronze,
  silver and gold trophies**, kept forever.
- **The Season screen**: a hero in the season's colors (number, theme, "N days to go"), a
  breathing tier emblem, rank, the points counting up and a bar filling to the next tier;
  this season's bonus and how many times it was earned; the track (12 stickers that pop in,
  lit when unlocked, the next one pulsing in gold, trophies with dashed gold rings); how to
  earn points; the **trophy shelf** of past seasons. No amber button (just Back).
- **Home**: a season card with the tier emblem, the bar and "N pts to tier N+1". It sits
  after the quests, and jumps to second in the Now feed for the first 2 days of a new season.
- **Tier-up celebration**: a celebration card ("Season tier 5, Sam!", "You unlocked the
  Rocket sticker", or "You won the Bronze trophy") once per new tier, from real data, after
  any level-up, badge, challenge or best. The highest tier celebrated is kept on the phone
  per user (`net-ai/season-seen/v1/<userId>`); the first look ever is recorded quietly, a new
  season starts from tier 0. Cleared with the rest of the phone's data on sign-out/delete.
- **Progress**: "Season N: Theme" under Week Wrapped, with the tier and trophies won.
- Reduce Motion: nothing breathes, pulses, fills or counts.
- Events `season_viewed` {season, tier} and `season_tier_reached` {season, tier}
  (migration `20261221000100_stage28_season_events.sql`).

Tests: `tests/core/seasons.test.ts`, `tests/ui/seasons.test.tsx`, and a Home tier-up test.
