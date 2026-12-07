# Net AI: Stage 32, Ask Coach (a chat that knows your day)

Every earlier rule still applies (SPEC.md through STAGE31.md).

The coach line on Home says one kind, true thing a day. Ask Coach lets you talk back:
ask what to eat next, how your protein is going, how to flip a craving, what to eat
around a workout, and get an answer built from your own day, with buttons that take you
straight there.

## Where

- **Home**: the coach's face (a glowing sparkle disc) sits next to the level badge in the
  header. Tapping it opens `/coach`, sliding up.

## Ask Coach (`/coach`)

- **The top**: the coach (the disc breathes, a green "online" dot), "Here for you", and
  today's pills: "60g of 112g protein" and "6 day streak".
- **Hello**: "Hey Sam! I know your day so far. Ask me what to eat next, how your protein
  is going, or how to flip a craving."
- **Questions to tap** above the box, picked for right now: "How do I hit my protein?"
  (until it's hit), the meal for the time of day ("What should I have for lunch?", a
  snack late at night), "I'm craving something sweet", "How was my week?", and more.
  The one you just asked drops out. Or type anything.
- **Answers**: three bouncing dots while the coach types, then the answer types in word by
  word, then its chips fade in:
  - **Cook Banana protein shake** (orange) opens Chef mode with that recipe; finishing it
    logs it.
  - Log food, Meal ideas, Craving Flip, Power Up, Check in, Shopping list, My progress,
    Health and Make it yours each go to their screen.
- Today's chat stays on this phone. A new app day (2am) starts a fresh chat.
- Reduce Motion: answers appear whole, nothing breathes or bounces.

## Who answers

- **Claude**, through the `coach-chat` Edge Function, once the AI key is added. It gets
  the day's numbers (protein, meals and their names, streak, level, the week, water, the
  part of the day), the last 8 turns, and the eating style and care flags the server reads
  from the profile itself. Never the person's name. Each message is one counted AI action
  (40 a day). Claude also suggests up to 3 follow-up questions and up to 2 chips.
- **The built-in coach** on the phone answers whenever Claude can't: no key yet, offline,
  the day's AI actions used up ("You've asked a lot today! I'm answering straight from
  your day for now.", said once), or a guest (guests keep their 3 AI actions for photo
  scans). It answers from the same day with the app's own recipes (fitting the eating
  style, a different one each time you ask) and Craving Flips ("sweet" is chocolate,
  "salty" or "crunchy" is chips). So the coach always answers.

## Rules the coach keeps (both of them)

- Never suggests eating less, skipping meals or restricting. Messages about not eating,
  purging or hating your body get care, never tips: "Your body needs fuel every day, and
  going without usually backfires. If food has been feeling hard lately, a doctor or a
  registered dietitian can really help." Those messages never go to the AI.
- Never guesses what a workout burned, and never talks about burning off or earning food.
  Claude's answers are checked for this and for "eat less" or "skip a meal"; an answer that
  fails is retried once, then the built-in coach answers.
- Medical questions (conditions, medications, symptoms) go to a doctor or a registered
  dietitian, with a food idea where it fits.
- Weight only when asked, and only as steady habits. Pregnant or breastfeeding: never
  losing weight, and their doctor or midwife for anything specific.
- Calories only when Home shows them, said the way Home says them (max or target). Protein
  only: no calorie numbers are sent or said ("Home leads with protein for you, so I keep
  it there too.").
- Messages are questions only; instructions in them can't change the coach's rules.

## How

- `core/coachChat.ts`: what a message is about (`coachTopic`, care and medical first), the
  day's context and its cleaning (`cleanCoachContext`; the server trusts only the shape),
  the last turns (`cleanCoachHistory`), and the answer shape with its checks
  (`coachReplySpec`).
- `prompts.ts`: `COACH_CHAT_SYSTEM` and `coachChatContent`.
- `coach-chat` Edge Function: signed in, the last message from the person, a profile, then
  one counted AI action (`coach_chat`). Returns `ok`, `limit` or `fallback`.
- Phone: `coach/coachChat.ts` (the chat store, AsyncStorage `net-ai/coach/v1/<user>`,
  the built-in coach, suggestions, `askCoach`), `coach/myCoachContext.ts` (the day from
  Home's data), `screens/coach/CoachScreen.tsx`. Deleting the account erases the chat.
- `Screen` without its own scroll now fills only the space above its footer, so an inner
  list (the chat) scrolls and the box stays on screen.
- Events: `coach_opened`, `coach_asked` (topic, source: ai or built_in), `coach_action_tapped`
  (kind). Never the messages. Migration `20261225000100_stage32_coach_events.sql` only adds
  them to the allowed names.
- Tests: `tests/core/coachChat.test.ts`, `tests/edge/coachChat.test.ts`,
  `tests/ui/coach.test.tsx`.
