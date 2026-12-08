# Net AI: Stage 34, Talk to log (say everything you ate in one go)

Every earlier rule still applies (SPEC.md through STAGE33.md).

Logging is the chore that makes people quit. In Stage 34 you tap the mic and say it
like you'd tell a friend: "two scrambled eggs, a slice of sourdough with butter and an
oat milk latte". The words appear as you talk, each food pops out as a chip, and a few
seconds later every food is a card with its protein, ready to log with one tap.

## Where it lives

- **Just say it** is the first thing in the quick-add sheet (the "+" in the tab bar) and
  at the top of Log food: a wide card with a breathing mic orb and "Two eggs, toast and a
  latte. Done."
- From a day sheet's "Log an earlier day", it logs to that day and meal, the same as the
  other ways to log.

## The screen

1. **Ready**: a big glowing orb that breathes, and a rotating "Try ..." line with ideas
   of what to say.
2. **Listening**: tap the orb. Rings pulse out from it, it swells with your voice, and
   what you say appears live. Each food it hears pops in as a chip with a check. It stops
   on its own after a short pause (or tap it again when done; 30 seconds at most).
3. **Reading your plate**: the orb turns into spinning sparkles while the foods are read.
4. **Found 3 foods**: the total protein rolls up ("+46g protein"), a bar shows where it
   gets you ("Gets you to 98g of 112g"; past it: "Protein target hit!"; already past:
   "Bonus protein!"), then a card per food: a glowing protein badge, the amount, calories
   (if they're shown in Settings), an Estimate tag when Claude read it, − and + (quarter
   steps from 1/4 to 10; "2 large" at 1 1/2 reads "3 large") and an x to drop it.
   - **Say more** adds to the list without starting over.
   - **Log all 3** logs every food at once. Home then celebrates them together: one
     ripple and one "+46g protein" burst for the whole plate.
   - **Start over** clears it.
- **Type it instead** is always there: the same reading from typed words (the keyboard
  mic works here too).

## Reading what was said

- Claude reads it first (the `voice-log` Edge Function, one AI action from the daily
  limit). It knows dishes, brands and restaurant food ("a chicken burrito" is one food,
  "mac and cheese" isn't two), reads past misheard words, and gives each an estimate.
- Past the limit, or when Claude can't answer (no key yet, offline, an error), the phone
  reads it itself: splits the foods ("and", commas, "with", "plus"), reads amounts ("two",
  "a couple of", "one and a half", "a dozen", "200 grams", "a big bowl of"), drops filler
  ("I had", "for breakfast", "from Chipotle"), and looks each one up in the food list,
  with looser tries when the first finds nothing. Foods it can't find are listed under
  **Not in the food list** with a **Search for it** link that opens search with the words
  filled in.

## Rules

- Nothing is logged until you tap Log. Nothing on the screen rewards eating less; the
  bar only fills.
- Never the words that were said in events or logs. Events carry counts only.
- Claude's answer is checked like every AI answer (banned words anywhere in it, at most 8
  foods, protein has to fit inside the calories) or it's retried once, then the food
  list takes over.
- Reduce Motion: the orb stays still, cards just appear, and no floating burst on Home.
- When the mic or speech permission is off: "The mic is off for Net AI." with **Open
  Settings**, and typing right there.

## How

- `core/voiceMeal.ts` (shared, pure): `cleanTranscript`, `splitSpokenFoods`,
  `spokenPortion` (picks the food's portion that matches what was said), `portionNumbers`,
  `looserQueries`, `singular`.
- `core/aiSchemas.ts`: `VoiceLogResult` and `voiceLogSpec`. `prompts.ts`:
  `VOICE_LOG_SYSTEM`, `voiceLogContent`, a 9 second limit. `aiLimits.ts`: `voice_log` is a
  counted action.
- `supabase/functions/voice-log`: auth, clean the words (400 if empty), one counted AI
  call, returns `ok` with items, `limit`, or `fallback`.
- Phone: `voice/speechCore.ts` (the speech engine: live text, loudness, problems),
  `voice/speechEngine.native.ts` (expo-speech-recognition, null in Expo Go so nothing
  crashes), `voice/speechEngine.ts` (web, the browser's Web Speech), `voice/voiceRead.ts`
  (Claude first, then the food list), `voice/voiceAmount.ts` (amounts as words),
  `screens/voice/` (`SayScreen`, `VoiceOrb`, `VoiceItemCard`, `SayHero`), route `/say`.
- `meals/mealActions.ts`: `logMeals` logs several foods and tells Home they came
  together.
- `app.config.ts`: the `expo-speech-recognition` plugin with the microphone and speech
  recognition reasons. Every plugin uses the same microphone reason.
- Events: `voice_started`, `voice_parsed` (items, missed, via), `voice_logged` (items).
  Migration `20261227000100_stage34_voice_events.sql` only adds the names.
- Tests: `tests/core/voiceMeal.test.ts`, `tests/edge/voiceLog.test.ts`,
  `tests/app/speechCore.test.ts`, `tests/app/voiceAmount.test.ts`,
  `tests/ui/voice.test.tsx`, and additions to `quickAdd`, `logFood` and `home` tests.

## To try it

- The mic needs a **new development build** (expo-speech-recognition is a native module):
  `npx eas-cli@latest build --profile development --platform ios`. In Expo Go the screen
  says talking needs the full build and offers typing.
- The web link works with the mic in Chrome and Safari (Web Speech).
- Server: apply migration `20261227000100_stage34_voice_events.sql` and deploy
  `voice-log`. Until then, the phone reads it with the food list.
