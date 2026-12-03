# Net AI: Stage 26, steps and sleep from Apple Health and Health Connect

Every earlier rule still applies (SPEC.md through STAGE25.md).

The check-in and the day mission now **fill themselves** from the phone's health store:
Apple Health on iPhone, Health Connect on Android. Read only; nothing leaves the phone.

- **Connect** (`screens/health/HealthSync.tsx`): under today's mission, a card with a
  beating heart, "Let your phone do the counting" and "Connect Apple Health". The phone's
  own permission sheet shows; then "Synced!" with confetti and today's steps and last
  night's sleep counting up. If nothing was allowed: a friendly line and "Try again".
- **Check-in**: on "How many hours?", last night's sleep sets the hours (to the half hour)
  with a chip, "From Apple Health: You slept 7h 12m". Not connected yet: "Fill it in from
  my phone" connects right there. The hours stay theirs to change.
- **Mission steps**: "6,214 of 10,000 steps" with a pulsing **Live** badge, the bar
  filling and "3,786 more to finish". At the target it finishes itself ("Counted for you.
  Steps done!") with a buzz and a ding. Tapping done by hand still works.
- **Settings**: a "Steps and sleep" switch (only on phones that have a store).
- How it reads (`health/health.ts`): steps from midnight to now; sleep from 6pm the
  evening before to now (3pm at the latest), asleep time only (in bed and awake are left
  out), with a watch and a phone on the same night counted once (`core/healthSync.ts`).
  Fewer than 60 minutes isn't a night. Fresh when Home or the check-in opens, when the
  app comes back, and every minute while one is open.
- Per platform: `healthSource.ios.ts` (`@kingstinct/react-native-healthkit`),
  `healthSource.android.ts` (`react-native-health-connect`), `healthSource.ts` (web: off).
- Config (`app.config.ts`): the HealthKit plugin (read-only usage text, no background
  delivery), the Health Connect plugin, `READ_STEPS` and `READ_SLEEP`, and Android
  minSdk 26. **These are native modules: a new development build is needed.**
- Events: `health_connected`, `health_steps_done` (migration
  `20261219000100_stage26_health_events.sql`).
- Reduce Motion: no beating, pulsing or counting.

Tests: `tests/core/healthSync.test.ts`, `tests/ui/healthSync.test.tsx` (Apple Health
mocked in `tests/ui/healthKitMock.ts`; Health Connect mocked in the test).
