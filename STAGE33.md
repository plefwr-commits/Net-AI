# Net AI: Stage 33, Coach leveled up (it leads, with moves to tap)

Every earlier rule still applies (SPEC.md through STAGE32.md).

Most people don't know what to ask a nutrition coach, so a chat box alone goes quiet.
In Stage 33 the coach speaks first, has a personality you pick, and offers six moves you
tap. Each move answers with a card you can play with, right in the chat. All of it works
with no AI key, and Claude makes it richer once the key is set.

## The opener

- The chat starts with the coach's **read of the day**, in its vibe: "Halftime, Sam!
  Let's make it count. 60g down, 52g to go. Want me to map out the rest?"
  - Nothing logged yet: "Nothing logged yet. A 30g start is 27% of your 112g already."
  - Close: "One snack gets you there." Hit: "Protein hit: 118g of 112g! Anything more is
    a bonus."
  - With a few weeks of logs: "I spotted a pattern in your logs too." Science vibe adds a
    protein fact instead.
- Under it, **Pick a move**: six colored tiles with a hint each ("Your path to 112g",
  "Your best: 4 of 5").
- Once there's a chat, the moves also sit as chips above the box, before the questions.

## The vibe

- A pill in the header: **Hype** (lightning, lime), **Chill** (leaf, teal), **Science**
  (flask, blue). Tap to switch. The opener, the coach's face and the send button change
  with it, and Claude gets the tone ("hype: high energy, short punchy sentences...").
- The vibe and the quiz best stay on this phone across days.

## The six moves

1. **Plan my day**: a protein path for the rest of today. The meals still ahead (a meal
   window that's over or already has a meal in it is skipped), a dish for each from the
   cookbook that fits how you eat, "+33g" on each stop, "Now" on the current one, a bar
   from where you are to where the path lands ("Lands at 118g"), a **Cook** pill per stop
   (Chef mode, finishing logs it), and **Reroll** for different dishes (the coach's line
   updates with it). A small gap is one stop; a snack is added only when the meals fall
   short.
2. **Fridge raid**: tap what's in your kitchen (only things that fit your eating style and
   what you avoid), then **Build my dish**. The cookbook dish that uses the most of what
   you picked comes up with **You have** (green checks) and **To get** (carts), **Add 2
   things to my list** (shopping list), **Another one**, and **Cook it**. When no cookbook
   dish uses at least two of what you picked, Claude makes one up from it ("Nothing in my
   cookbook fit, so I made this one up from what you have."), ready for Chef mode. Typing
   "what can I make with eggs and rice?" does the same thing straight away.
3. **Surprise me**: a slot reel of dish names (only ones you eat) that slows down and lands,
   with a haptic. **Spin again** for another. Reduce Motion: it just shows the dish.
4. **Protein quiz**: which has more protein? Five rounds, every food fitting how you eat,
   never a pair too close to call (4g apart or more, USDA typical amounts). Tap a side,
   the grams reveal, "Correct!" and a combo ("3 in a row!"), "Close one!" when wrong, then
   a final score with a tier ("Perfect score! Protein genius."), confetti for a new best,
   and **Play again**.
5. **What I noticed**: swipeable insight cards from the last four weeks of logs: your
   protein MVP food, your power day of the week, how strong starts (25g+ first meal) hit
   the target more often, when your protein lands (after 5pm), workout days versus rest
   days, and the last two weeks. Under 3 days logged: "Log for 3 days and I start spotting
   patterns."
6. **Rate my plate**: your last meal by protein alone ("Room to boost", "Solid fuel",
   "Protein powerhouse") on a 40g gauge with the 30g sweet spot marked, and up to three
   easy boosts in different sizes ("3 tbsp hemp seeds +10g"). One tap logs the boost as
   its own meal, the gauge fills and the badge levels up.

Moves also run from words: "plan my day", "rate my lunch", "what patterns do you see",
"quiz me", "surprise me", "what can I make with...". Hard moments and medical questions
never turn into a move.

## Rules

- Nothing suggests eating less. The path only adds dishes, the plate only adds protein,
  and the plate is rated by protein, never by how much was eaten.
- Everything fits the eating style and what they avoid: path dishes, fridge items, the
  reel, quiz foods and boosts.
- Claude still gets numbers only. The patterns it hears are plain numbers (MVP food name,
  strongest weekday, first meal average, share after 5pm, days logged in two weeks), never
  the log.
- A dish Claude makes up is checked like every AI answer (banned words anywhere in it),
  and its protein has to fit inside its calories, or the answer is retried.

## How

- `core/coachMoves.ts` (shared, pure): `coachMoveFor`, `proteinPath`, `FRIDGE_ITEMS`,
  `fridgeItemsIn`, `fridgeMatches`, `fridgeItemsUsed`, `surpriseDish`, `QUIZ_FOODS`,
  `quizRounds`, `quizTier`, `plateTier`, `BOOSTS`, `plateBoosts`, `coachInsights`,
  `coachPatterns`. Seeded so a spin or a quiz is reproducible in tests.
- `core/coachChat.ts`: `vibe` and `patterns` in the context (cleaned), the moves as chip
  actions, and an optional `dish` in Claude's answer. `prompts.ts`: the tone line, the
  patterns section, "Be creative and lead", and when to add a dish.
- `coach-chat` returns `dish` (or null) with the answer.
- Phone: `coach/coachChat.ts` (cards on messages, kept with the day's chat: `runMove`,
  `buildFridgeDish`, `nextDish`, `listDishNeeds`, `rerollPath`, `answerQuiz`,
  `addPlateBoost`, `setCoachVibe`, `coachRead`), `coach/myCoachContext.ts` (`myCoachDay`:
  today's meal times and four weeks of meals), `screens/coach/CoachCards.tsx` (the cards),
  `screens/coach/CoachScreen.tsx`.
- Events: `coach_move_used` (move, typed), `coach_vibe_set` (vibe), `coach_quiz_done`
  (score, rounds, new_best), and `coach_action_tapped` with kind `boost`. Migration
  `20261226000100_stage33_coach_moves_events.sql` only adds the names.
- Tests: `tests/core/coachMoves.test.ts` (new), `tests/core/coachChat.test.ts`,
  `tests/edge/coachChat.test.ts`, `tests/ui/coach.test.tsx`.
