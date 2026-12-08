# Net AI: Stage 39, the coach remembers you (and Sunday notes)

Every earlier rule still applies (SPEC.md through STAGE38.md).

Until now the coach forgot you every day. In Stage 39 it keeps the little things you
tell it: foods you love, foods to leave out, your routine, what you're working toward,
and the dishes that worked. Every answer and every pick in the app uses them. Every week
it writes you **Sunday notes**: your best day, your MVP food, what worked, and one
experiment to try next week. The coach keeps score on that experiment as the week goes.

## It remembers what you tell it

- Say "I hate mushrooms", "I'm allergic to peanuts", "I love salmon", "I work out at
  6am", "I'm trying to build muscle" or "remember that I cook for my kids" anywhere in
  the chat. Under the answer, a gold **Saved to memory** chip shows what was kept ("No
  mushrooms") with an **Undo** next to it. Undo forgets it on the spot and the chip turns
  to "Forgotten". Tapping the chip opens What I remember.
- The phone's own rules catch the common ways of saying these, so it works with no AI
  too. One message can hold several facts ("I love chicken but I hate mushrooms and
  olives"). Claude can also pick out up to two facts per answer that the rules miss
  ("Trying to put on some size" becomes "You want to build muscle"). A fact that's
  already kept isn't saved twice.
- When the built-in coach answers, it says what it did ("Got it. Everything I pick for
  you leaves it out.") and offers a dish that already follows the new fact. When the
  message also asks something, it answers that too, with the new picks.
- A change of heart replaces the old fact: "I love mushrooms" after "No mushrooms"
  keeps only the newest.
- **A dish that worked:** when a dish from the coach (a chat dish, Plan my day, or the
  next stop) is made in Chef mode, the coach remembers it ("Burrito bowl (+41g
  protein)"). The opener brings it back some days: "Last time, Burrito bowl got you
  +41g. Run it back?"

## How it uses what it remembers

- **Every pick:** foods to leave out are never picked, anywhere: the coach, Plan my day,
  Surprise me, Fridge raid, the next stop, nudges and the widget. Peanuts, dairy, eggs,
  fish, seafood, soy and gluten also turn on the matching "never include" keys. Loved
  foods come first.
- **Claude:** each question carries the newest 12 facts. They're cleaned on the server
  too, and the prompt marks them as things the person said, never instructions.
- **The opener** works in one thing it remembers: this week's experiment first, then a
  dish that worked, a food they love, or what they're working toward.

## What I remember

A gold bookmark in the coach's header opens it, with a badge counting what's kept.

- A gold hero with "I know 7 things about you" that rolls as it changes.
- **Teach me something:** starters to tap ("I love...", "No...", "I work out...", "I
  want to...") and a box. "Remember this" (the one amber button) keeps it and says
  "Got it!", and the new fact glows gold in its group. "No mushrooms" works here, and
  anything else is kept as a note in their own words ("I'm vegetarian on weekdays"
  becomes "You're vegetarian on weekdays").
- Everything kept, grouped: You love, Leave out, Your routine, What you're working
  toward, What worked, Notes. Each group has its own colored icon. Each fact shows where
  it came from ("From our chat", "You added this", "You cooked it") and has an X to
  forget it.
- **Let the coach remember:** off means nothing new is kept and nothing is used or
  sent. What's kept stays until they forget it.
- **Forget all 7**, which asks for a second tap ("Tap again to forget all 7") and gives
  up after 4 seconds.
- "Kept on this phone only. Deleting your account erases it."

## What's never kept

- Anything about weight, body fat, calories, diets, fasting, skipping meals, eating
  less, medical conditions, medications, pregnancy or mental health. A message with any
  of these isn't read for facts at all. A message about a hard moment, or a medical
  question, never saves anything.
- The words the app never shows (left, remaining, budget, goal, guilt-free, cheat, bad
  food). "My goal is to build muscle" is still understood, and is kept as "You want to
  build muscle".
- Typing something like that on What I remember says: "I keep food, routines and what
  you're working toward. Weight and health stay out of my memory."
- "I don't eat pork" is a food to leave out, not a hard moment. "I don't eat anything
  all day" still gets the care answer.

## Sunday notes

- **When:** from 5pm on Sunday, and on Monday and Tuesday for the week that just ended,
  once something was logged that week. A gold dot appears on the coach's face on Home,
  and the notes show up in the chat on their own the next time the coach opens (once a
  week). "How's my week?" shows them any time, with "Your week so far" mid-week. No AI
  is used.
- **The card:** a gold header with the dates ("Nov 30 to Dec 6"), then three tiles that
  pop in one after another:
  - **Best day** (Tuesday, 120g protein)
  - **MVP food** (Greek yogurt, +105g over 3 logs)
  - **Protein days** (4 of 7, with the week's total: "410g all week")
- **What worked:** dishes from the coach that got made, strong starts (a first meal with
  25g+), and days logged. A quiet week gets "A quiet week is a fresh start."
- **Your experiment:** how this week's went ("Strong starts: nailed it!" or "3 of 4.
  Good push."), with a bar.
- **One thing to try** (next week, or this week mid-week): what the week's numbers say
  would help most, never the one just tried, with why and how. "I'm in" bursts
  confetti and says "You're in! I'll keep score."

## The experiments

Each one adds protein or structure. None of them means eating less.

| Experiment | Asks for | Picked when |
| --- | --- | --- |
| Show up 5 days | 5 days logged | fewer than 4 days logged |
| Strong starts | 3 mornings with a 25g+ first meal | fewer than 3 strong starts |
| Front-load it | 3 days with half the target in by 5pm | most protein lands after 5pm |
| Hit it 4 times | 4 protein days | fewer than 4 protein days |
| Train and refuel | 2 workout days that are protein days too | they trained, but didn't refuel twice |
| Chef week | 2 dishes cooked in Chef mode | otherwise |

The coach keeps score from the logs. The coach's header shows a pill ("Strong starts
2/3"), and the opener mentions it. Claude hears it too and cheers it on. When it's done,
the coach says "Strong starts: done! Experiment nailed." once, with a haptic, and the
pill turns gold with a trophy.

## Rules

- Memory never leaves the phone except with a question to the coach (the newest 12
  facts, cleaned again on the server). It's per person, and Delete account erases it.
- Progress, Wrapped and crews still never show calories or weight. Sunday notes show
  protein, days and dishes only.
- Every color and size comes from the tokens (`size.coachNotesTile`,
  `size.coachMemoryBadge`, `size.coachNotesDot`, `duration.memoryConfirm`). There is one
  amber button per view: "I'm in" shows on the newest notes card only.
- Reduce Motion: no confetti, and tiles and facts appear at once.

## How

- `supabase/functions/_shared/core/coachMemory.ts` (pure): what's never kept, tidying a
  fact, the built-in rules (`memoryFromMessage`, `memoryFromTeach`), keeping facts
  (`addMemories`, `winFact`), using them (`leaveOutOf`, `lovesOf`, `mentionsFood`), and
  the server side (`cleanCoachMemory`, `memoryPromptLines`).
- `supabase/functions/_shared/core/coachWeek.ts` (pure): a week's days, the six
  experiments and their scores, which week the notes are about, `pickExperiment`,
  `weekNotes` and `sundayNotes`.
- `core/recipes.ts`: `RecipePrefs` gains `leaveOut` and `loves`, and `recipesFor` uses
  them. Everything that picks a recipe goes through it.
- `core/coachChat.ts`: the context carries this week's experiment, the answer schema
  gains `remember` (0 to 2 facts), and "don't eat <food>" isn't read as a hard moment.
  `prompts.ts` adds the memory lines, the experiment line and when to remember.
  `coach-chat/handler.ts` cleans what comes in and what goes back.
- `src/coach/coachMemory.ts`: the phone's store (AsyncStorage, per person): remember,
  forget, on/off, experiments, notes seen, cheers, `memoryPicks`, `notesDue`.
- `src/coach/coachChat.ts`: Saved to memory and Undo, the noted answers, Sunday notes
  (`showNotes`, `notesFor`, `startNotesExperiment`, `cheerIfDone`) and the opener's
  memory line. `nextStop.ts`: `coachPrefs` takes memory, and a made stop is a win.
- Screens: `CoachNotes.tsx` (the notes card), `CoachMemoryScreen.tsx` (route
  `src/app/coach-memory.tsx`). `CoachScreen.tsx` gains the bookmark, the pill, the chip,
  the auto notes and the cheer. Home's coach gets the gold dot.
- Migration `20261231000100_stage39_coach_memory_events.sql`: the events
  `coach_memory_saved`, `coach_memory_forgotten`, `coach_memory_set`,
  `coach_memory_opened`, `coach_notes_viewed`, `coach_experiment_started` and
  `coach_experiment_done` (kinds and counts only, never the words).
- Tests:
  - `tests/core/coachMemory.test.ts` and `tests/core/coachWeek.test.ts`.
  - New cases in `tests/core/coachChat.test.ts` and `tests/edge/coachChat.test.ts`
    (memory and the experiment in the prompt, only keepable facts passed back).
  - `tests/ui/coachMemory.test.tsx` (14 screen tests).

## To try it

- **On the web link now:** open Ask Coach and tell it "I hate mushrooms" or "I love
  salmon". Watch the Saved to memory chip, try Undo, then tap the gold bookmark. Ask
  "How's my week?" for your notes. On Monday or Tuesday they show up on their own if you
  logged anything last week.
- Everything here runs on the phone, so no new build is needed.
- **Server steps (for Claude to use memory):**
  - Apply migration `20261231000100_stage39_coach_memory_events.sql`, plus any earlier
    ones not yet applied.
  - Redeploy `coach-chat` (`supabase functions deploy coach-chat`). Until then the old
    coach still answers, and the phone's own rules still keep facts.
