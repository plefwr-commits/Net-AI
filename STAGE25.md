# Net AI: Stage 25, the Now feed on Home

Every earlier rule still applies (SPEC.md through STAGE24.md).

Home had grown to a dozen cards. Now it shows **the three that matter right now**, and
keeps the rest one tap away.

- Under the rings: a header for the time of day with a bobbing icon, "Your morning"
  (a sun), "Your afternoon", "Your evening", "Wind-down" (a moon), and a line ("Three
  things to start strong.").
- The three cards pop in one after another (`home/feedOrder.ts`):
  - Morning: the check-in (or today's mission), tonight's planned dish, Cook this.
  - Afternoon: the check-in or mission, the planned dish, today's quests.
  - Evening: tonight's dish, the day score, the mission.
  - Late night: the day score, the mission, what the app noticed.
  - Something new the app noticed jumps to second. Cards that aren't there are skipped.
- **"6 more for today"**: a pill with the hidden cards' icons stacked; tapping it springs
  open the rest (health score, Craving Flip and Power Up, quests, the weekly challenge,
  the streak and flips tiles...) and "Show less" closes it. Hidden cards stay mounted so
  their celebrations still run.
- Always on Home: the greeting, the week orbs, the rings, the coach line, the pace card,
  nudges, today's meals and Power Ups.
- Reduce Motion: no bobbing or popping.

Tests: `tests/core/feedOrder.test.ts`, and the Now feed case in `tests/ui/home.test.tsx`.
