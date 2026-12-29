# Net AI: made with women in mind

Every earlier rule still applies (SPEC.md through STAGE57.md, DESIGN.md). Women first,
men welcome: nothing says "for women only", and a man's app doesn't change unless they
turn these on. Six parts, one at a time:

1. Features that help women (done)
2. More kindness and wellness (done)
3. A more feminine look, to about half (done)
4. Words and tone (done)
5. The first screen and the store page (done)
6. Bringing the hidden help forward (done)
7. A Health score that counts more than protein (done)

## Part 1: features that help women

### The feel-good check-in (Today)

One card above today's meals, answered once a day in about ten seconds: sleep, energy,
mood, stress, tummy (five drawn faces each), then a craving. Nothing is kept until the
last tap. The card then answers with a kind line, two dishes for the next meal and a
snack.

- It starts on for women and anyone who would rather not say, off for men. Settings,
  Feel-good check-in, changes it for anyone.
- While it's on it replaces the Food and feel card's own check and the "How did you
  sleep?" prompt, so nothing is asked twice. Energy, mood, tummy and sleep still feed
  the Food and feel lab.
- A sleep answer from the good morning check-in counts, so sleep isn't asked again.

### Foods for today

What the answers say, dishes for the next meal and a snack with why each is here, a
question for Coach that is written but never sent for them, Craving Flip, and the last
seven days.

How dishes are picked (`@core/feelGood.ts`): the lowest answer comes first, then the
craving. The snack answers the craving even on a day with many low answers. A rough
night or a stressful day gets dishes with few steps; low energy gets iron and protein;
an unsettled tummy never gets anything spicy or heavy. What they've had least of this
week (iron, calcium, fiber) breaks ties. It always respects how they eat.

Four heavy days within seven, today or yesterday among them, bring a card with a way to
talk to someone. It's free and it's never recorded.

### Iron, calcium and fiber

Counts the **days** a rich food was logged, never milligrams: most food doesn't list
its iron or calcium, so a number would be a guess. Shows the foods it came from, easy
ones to add to the shopping list, and the official daily amount for their age.

Today is free. The seven days are part of Plus once Plus can be bought; until then they
are open to everyone and the page says so.

### Extra help

Chosen in setup (one question, easy to skip) or in Settings: my cycle (turns
cycle-aware mode on), pregnancy or a new baby, perimenopause and after, feeling tired,
stress and sleep. Each page has a few tips, dishes to repeat, and when to call a doctor.

Anyone who is pregnant or breastfeeding, or chose pregnancy or a new baby, is never
offered raw fish, cold smoked fish or cold deli meat, anywhere in the app
(`isExpecting`, `NOT_EXPECTING`).

### Private

The answers and what they chose to get help with are kept on the phone only. They're
never sent, never part of the profile, never in a usage event, and are erased with the
account. Coach may be told the clearest food and feel pattern (Stage 44), never the
answers.

### Where the health lines come from

- Iron and calcium amounts: National Institutes of Health, Office of Dietary Supplements
  (ods.od.nih.gov).
- Food safety in pregnancy: foodsafety.gov/risk/pregnant.
- Urgent warning signs up to a year after birth: CDC, Hear Her (cdc.gov/hearher).
- The mothers' line, 1-833-TLC-MAMA: US Health Resources and Services Administration.
- Bleeding in perimenopause: Harvard Health and Cleveland Clinic.

These are estimates and ideas, not medical advice. Check the lines again before launch
(LAUNCH.md).

## Part 2: more kindness and wellness

Small things to do for yourself, with no streak, no points and nothing to fall behind
on. Shown with the feel-good check-in (on for women, off for men unless they turn it
on). All of it is free.

### One kind thing (Today)

One small act of care a day: step outside for five minutes, say no to one small thing,
take one extra minute in the car. There are 28 (`KIND_THINGS`), each tagged with the
answers it helps with and whether it belongs to the day or the evening.

- A low answer in the check-in picks one that fits it. What they did this week waits its
  turn. "Another idea" moves on.
- None of them is about eating less, weight or looks, and none costs money.
- It's a card in Today's feed. On a hard day (low mood or a lot of stress) it leads.

### Breathing with the flower

A gold-line peony opens as they breathe in and closes as they breathe out. Half a
minute, two minutes, or three before sleep.

- Four seconds in, six out. "Shorter breaths" makes it three and four, for anyone
  pregnant or stuffed up, and is remembered.
- Nobody is asked to hold a breath. The screen says to stop and go back to a normal
  breath when dizzy.
- A light tap from the phone marks each change, so it works with eyes closed. A screen
  reader says the words. With Reduce Motion on, the flower stays still.
- A hard answer in the check-in offers three slow breaths, one tap away.

### One good thing

One line about today, up to 140 characters. On a hard day an earlier one comes back:
"You kept this for a day like today." Any of them can be changed or deleted.

### The bouquet

A day with a kind thing, a breath (three breaths are enough) or a good thing puts one
flower in that week's bouquet: a peony, a daisy or a tulip. A new bouquet starts on
Monday and earlier ones are kept. A week with none simply isn't shown.

Everything lives on **Time for you**, opened from Today's card, the Health tab, and the
stress and sleep page (where breathing comes first).

### Private

Kept on the phone only (`net-ai/kind/v1`), for a year, and erased with the account. Never
sent, never in a usage event, never told to Coach, never in a report or a share picture.

### Where the breathing lines come from

A slow breath with a longer out breath is common advice for a stressful moment (NHS,
NHS inform, HealthLink BC). The evidence is modest, so the app calls it a quiet minute
and promises nothing else.

## Part 3: a softer look, about halfway

The marble and gold stay. Around them the app gets warmer: a blush wash over the marble,
rounder cards, chosen chips in blush, icon squares in blush, butter and sand, and gold-line
peonies in the corner of a page and beside Home's rings.

- **Everyone sees it first**, so the welcome and setup are the same for all.
- **After setup, women keep it**, and so does anyone who'd rather not say. **Men get the
  white marble** the app had before, exactly as it was.
- **Anyone can switch** in Settings, Look and numbers, where each look is shown as a small
  picture of itself. It changes at once. A pick stays through sign out, and is forgotten
  when the account is deleted.
- The home screen widget and the cooking timer on the Lock Screen follow the look.
- It's kept on the phone (`net-ai/look/v1`), never sent, and never in a usage event.

Kept from going further on purpose: no pastel page, no pink buttons, no script fonts. Gold
is still the one color that means "do this". How it's built is in DESIGN.md, "Two looks".

## Part 4: words and tone

The app used to talk like a sports coach: quests, XP, Power Ups, "Protein hit!". Now it has
two ways of talking, and the first one is a kind friend who knows food.

| | Warm | Sporty |
| --- | --- | --- |
| A full protein day | "Protein done" / "You ate well today." | "Protein hit" |
| What they earn | points | XP |
| Moving | Log a workout; a walk counts | Power Up |
| Levels | Seed, Sprout, up to Evergreen | the names it always had |
| The coach starts | Calm, with a leaf | Hype, with a bolt |

- **Everyone starts warm**, so the first screens and setup are the same for all.
- **After setup, women keep it**, and so does anyone who'd rather not say. **Men get the
  sporty words** the app always had, exactly as they were.
- **Anyone can switch** in Settings, Look and numbers, under the look. Each choice shows a
  line it would say. The look and the voice are picked separately.
- It covers the whole app in English and Spanish: Home, Coach, check-ins, badges, levels,
  seasons, Week Wrapped, reminders, Siri, the widget and the watch.
- A coach mode someone picked stays, whichever voice the app has.
- It's kept on the phone (`net-ai/voice/v1`), never sent, and never in a usage event.

Warm doesn't mean vague. The numbers, the safety pages, the privacy words and the medical
wording are the same in both, and neither one ever praises eating less. How it's built is
in DESIGN.md, "Two voices".

## Part 5: the first screen and the store page

### The first screen

It used to say "Snap your plate. Fill the ring." over a ring filling with grams of protein.
Now it asks how you are:

- The headline is "Eat for how you want to feel."
- Under it, "How are you today?" with four faces: tired, stressed, craving, good. Tap one
  and three dishes that fit show up, with a kind line.
- The line under that names the help: your cycle, a new baby and perimenopause.
- No grams, calories or weight anywhere on it, and nothing tapped is kept or sent.
- It's the same for everyone. It never says "for women", and never says who it isn't for.

### The store page (STORE.md)

- New name line, subtitle, short description, keywords and description in both languages.
  How you feel and every phase come first; the photo log, Coach and GLP-1 follow.
- "Everyone is welcome here" is in the text, next to the two looks and the two voices.
- Cycle dates are called estimates, not for birth control or planning a pregnancy.
- Eight pictures instead of six, on blush and rose marble with the gold-line peonies: how you
  feel, the photo scan, every phase, Coach, iron and calcium and fiber, a minute for you,
  GLP-1, and the plant garden. Every screen on them is the real app.
- `npm test` checks the limits, that women's needs come before Coach in the text, and that
  no sports words or body promises creep in.

## Part 6: the hidden help, brought forward

What was still open: someone who skipped setup's question found her cycle near the bottom of
the Health tab, under the GLP-1 row. Perimenopause, a new baby, feeling tired and stress were
nowhere on it, and Settings only said "Feel-good check-in: On".

- **Health tab:** "Extra help for you" sits right under the score. What she chose comes first,
  then a minute for herself, and iron, calcium and fiber. If she chose nothing, her cycle is
  first (the baby page while pregnant or breastfeeding), and the last row names what else
  there is.
- **Today** asks once, from the second day: "Want extra help with anything?" One tap adds it
  and opens its page. "Not now" puts it away for good. It never shows to men, to someone who
  chose already, or to anyone who turned the check-in off.
- **Setup's last screen** shows what she asked for as part of her plan ("Also ready for you").
- **Settings:** the row is "Check-in and extra help" and names what's in it. "My cycle" there
  is the same switch as the cycle page: taking it back keeps the dates.
- **Each page of help** can be kept on the Health tab with one tap.
- **Coach** opens the page that fits when she mentions it ("hot flashes keep me up", "tengo
  cólicos"), with or without the AI. A cramp gets the tip for it. Very heavy bleeding, or pain
  or bleeding while pregnant, gets "call your doctor" first, in the app's own words, never the
  AI's.
- **Names:** in the warm voice it's "Your cycle", not "Cycle-aware mode". The cycle page now
  always says when to call a doctor, like the other pages.
- **Words:** fewer lines sell protein where they can talk about her: Craving Flip, eating out,
  Coach's hello and Coach's facts.

Counted the same way before Part 1 and now (English, warm voice), phrases with:

| | Before | Now |
|---|---|---|
| Game words (quests, XP, levels, streaks, badges) | 136 | 65 |
| Women, menopause, perimenopause | 0 | 10 |
| Calm, stress, glow, balance | 3 | 18 |
| Protein | 312 | 303 |

Protein stays high because it's the number the app keeps: most of those are labels such as
"38g protein".

Private: what she chose, and that she was asked, stay on the phone (`net-ai/feel-good/v1`).
A usage event only says a Coach button of the kind "help" was tapped, never which page.

Men's Today and Health are the same as before. In Settings, that one row has its new name.

## Part 7: a Health score that counts more than protein

Half of the Health score was protein (protein against the plan, and protein per meal). With
the feel-good features on, it now has five parts that count the same:

| Part | Full with |
|---|---|
| Rest | 5 of the last 7 days with a good night, a rest day or a minute for herself |
| Iron, calcium and fiber | 5 days with a food rich in each, and 5 days' worth of fiber |
| Protein | the plan's protein, on the days she logged |
| Moving | 150 minutes, as before |
| Logging | 5 of the last 7 days |

- **A rough night never takes anything away.** Rest counts what she did have, and a minute of
  breathing or one kind thing counts as much as a good night. Someone up with a baby or with
  hot flashes can fill it.
- **Logging never lowers it on the day.** Protein counts today once today helps the average.
- **Pregnant, breastfeeding, or a new baby chosen:** moving is left out, and the score is four
  parts. When to start again is between her and her doctor.
- **The one small thing** can be tapped, and opens where to do it. It names a real food that
  suits how she eats, never asks for something today already had, never sends anyone for a
  walk on a rest day, and on a hard day only asks for a quiet minute.
- Today's small Health card shows the same score.
- **Men keep the first score**, exactly as it was, unless they turn the check-in on. Turning
  it off brings the first one back.

Private: worked out on the phone, and never sent, not even as a usage event. The rules are in
`core/wellScore.ts`; `src/health/score.ts` picks which score someone has.

## Part 8: her cycle and her day, together

Before this, the cycle page and the daily check-in didn't know about each other: she was
asked how she feels twice, and Foods for today was the same on every day of the month.

- **One check-in.** When she follows her cycle, the daily check-in has one more question:
  "How does your body feel?" with cramps, bloated, headache and tender. During a period it
  also asks about a heavy flow, and when a period could start it has "My period started
  today". It's saved with her cycle as soon as she answers. The cycle card no longer asks
  again: it says her answer back with a tip.
- **Food that follows the month.** Period days lean on iron. The week before leans on food
  that keeps her full, and says hunger is normal then. A heavy flow puts iron first. Cramps
  get foods with magnesium or omega-3, bloating gets the gentlest dishes there are, and a
  headache or feeling tender gets the quickest ones. How she slept and her craving still count.
- **Get ready.** In the last three days, and while a period is due, the cycle card moves up
  and becomes a short list for home: two iron foods that change each cycle, fruit, dark
  chocolate, and pads or tampons. One tap puts each on her shopping list. It follows how she
  eats.
- **A quiet note.** If she asks for it on the cycle page, her phone says "A little heads-up"
  two days before, at 10am. It never says what it's about, so nobody reads it on a locked
  screen. It works with meal reminders off, and only in the phone app.
- **What her cycle page learns** now counts the check-in's answers too (tired, low mood,
  cravings).
- **Colors:** each phase has its own warm color and its own small picture, so the next two
  weeks can be read without telling colors apart.

What the wording rests on: hunger can rise before a period (a 2024 review of studies found
about 170 calories a day on average, with mixed methods, so the app says "many people");
warmth and gentle movement help cramps, while the evidence for magnesium and omega-3 is
weaker, so it says "may"; and the CDC's signs of heavy bleeding, which end in "call your
doctor". There is still nothing about fertility or birth control.

It stops while she is pregnant or breastfeeding, and without the check-in the cycle card asks
by itself as before. Men see no change.

Private: everything stays on the phone (`net-ai/cycle/v1`, `net-ai/feel-good/v1`), the note is
scheduled by the phone itself, and no usage event mentions any of it. The rules are in
`core/cycle.ts` and `core/feelGood.ts`.

## Part 9: perimenopause that learns about her

Before this, the page about perimenopause was the same for everyone: a few tips, three dishes
and when to call a doctor. Some of those dishes were spicy. Nothing in the app knew what a hot
flash was, so nobody could tell whether theirs were getting better, or what went with them.

- **In the daily check-in.** With this help chosen, "How does your body feel?" also has hot
  flashes (and how many), night sweats, achy joints and a foggy head, and asks whether there
  was caffeine, alcohol or spicy food since last night. What her logged meals seem to have is
  marked already, and one tap takes it back.
- **One tap on Today.** In a week that has had a hot flash or a night sweat, Today has a card
  with "I had a hot flash". It says something kind back, offers a quiet minute to breathe, and
  can be undone.
- **Her last 14 days in one picture** on her page: hot flashes, night sweats and sleep. A tap
  on a day says it in words. A day with nothing noted stays empty, so it never looks like a
  good one.
- **What goes with them.** After 14 answered days, caffeine, alcohol and spicy food each get a
  plain answer from her own last five weeks, with the numbers. "No link" is an answer too, so
  nobody gives up coffee for nothing. Until there is enough to go on, it says so.
- **Food.** On a hot day, Foods for today brings dishes that need little or no cooking, at
  dinner too, and leaves spicy ones out. If her own days say spicy food makes no difference,
  the spicy dishes come back.
- **Her periods.** The page and cycle mode count the days since her last one, instead of asking
  for a date that isn't coming, and explain what twelve months without one means. Bleeding
  after a year without a period always says to call a doctor.
- **It says there is help.** When five of the last seven days had a hot flash or a night sweat,
  the page says she doesn't have to put up with it, and that there are treatments with
  hormones and without.

What the wording rests on: what sets off a hot flash differs from woman to woman, and the
Menopause Society's 2023 statement found no good evidence that avoiding triggers, cooling down
or breathing treats them. So the app never tells her to stop having something, says "went
together" and never "caused", and points to a doctor for treatment.

How it decides: a link needs at least four days on each side, at least half a hot flash a day
of difference, and a difference twice as big as chance usually makes. In a test with 400
made-up women whose hot flashes had nothing to do with alcohol, it saw a link in fewer than 5
of 100. "No clear link" needs seven days on each side.

It waits while she is pregnant or breastfeeding. Men, and anyone who didn't choose this help,
see no change, apart from one doctor line in cycle mode about bleeding after a year without a
period.

Private: everything stays on the phone (`net-ai/perimenopause/v1`), goes with the account, and
no usage event mentions any of it. The rules are in `core/perimenopause.ts`.

## Part 10: pregnancy and a new baby, stage by stage

Before this, one page answered for all of it: the same tips and the same three dishes at 6 weeks,
at 38 weeks and with a five-month-old. The app also suggested food that isn't safe in pregnancy:
cold queso fresco on huevos rancheros, rare beef pho, sushi and poke when eating out.

- **Where are you right now?** One question on the page: pregnant (with a due date, or without one
  yet) or the baby is here. From then on the page follows her: the week and the trimester, what
  helps now, dishes for that stage and when to call a doctor.
- **Her day makes room for more.** Her calories go up by what US advice gives for each stage:
  nothing extra in the first trimester, 340 in the second, 450 in the third and 340 while
  breastfeeding. Saving a stage also sets her plan to pregnant or breastfeeding, and says so
  before she saves. With Numbers off it says the same without a number.
- **Is it safe to eat?** 70 kinds of food, found by more than 1,700 names in English or
  Spanish, with a plain answer for pregnancy and one for breastfeeding. Where the answer is "not
  right now", it also says what to do about having had some already. "Raw", "smoked" and "runny"
  change the answer. A name it only half knows ("pennyroyal tea", "chicken tikka") gets "The
  closest we have" and never a plain yes, a typo gets "Did you mean one of these?", and a food it
  doesn't know gets the rules that hold for any food and the advice to ask. Coach gives the same
  checked answers, never the AI's own.
- **Coach puts her safety before food.** While pregnant or in the year after a birth, "I'm bleeding,
  can I eat sushi?", a bad headache, a baby who moves less or throwing up all day gets who to call
  first, in the app's own words. For everyone, any message about hurting yourself or your baby, or
  not wanting to live, gets 988 and 911 right away, and "Find support" stays on every answer for
  the rest of that day.
- **Only safe food is suggested** while pregnant, everywhere: recipes, Craving Flip, eating out,
  the week plan, the plant garden, protein per dollar, and what the AI answers. Hand-picked lists
  leave dishes out, and a word check catches what the AI might send anyway.
- **In the daily check-in,** "How does your body feel?" has the signs of her stage: queasy,
  heartburn, backed up, a headache and swelling while pregnant; sore, very hungry, backed up and
  "only one hand free" after. Foods for today answers with plain food, food that is easy on
  heartburn, or food to eat with one hand. A headache or swelling always says when to call.
- **When a pregnancy ends.** "My pregnancy ended" puts the page away: the weeks stop, the date and
  her answers are erased, her plan no longer says pregnant, and nothing brings it up again. The
  page then has care for her and the support lines, and no baby food. Three weeks after a due date
  with no word, the app stops counting and only asks how she is.
- **Setup no longer answers for anyone.** The birthday, height and weight cards used to count as
  answered as soon as the wheel or ruler came to rest, so Next worked with a made-up age. They now
  wait for a spin, a tap or a drag.

What it rests on: foodsafety.gov, the FDA and the CDC for germs, the FDA and EPA for fish, ACOG and
the March of Dimes for caffeine, MedlinePlus, NIDDK and health.gov for calories, NIH for iron, and
the CDC's Hear Her campaign for the signs that need a call. An OB, a midwife or a registered
dietitian should read it before launch (LAUNCH.md).

Men, and anyone who isn't pregnant and didn't choose this help, see no change apart from the setup
fix.

Private: the dates and the signs stay on the phone (`net-ai/baby/v1`), go with the account, and no
usage event mentions them. What she looks up isn't kept. Her plan on the server says "pregnant or
breastfeeding", as it always has. The rules are in `core/baby.ts`, `core/babyDishes.ts` and
`core/safeFoods.ts`.

## Part 11: a page for the doctor's visit

Visits are short, and "when was your last period?" is hard to answer from memory. She had been
noting all of it in the app, with no way to bring it. The report the app already had is about food,
for a dietitian or a trainer.

- **For your doctor's visit** is one page in her own voice: what she wants help with most, her
  questions, where she is (weeks and due date, or a new baby), her last periods and how far apart
  they come, how she has felt over eight weeks as "10 of 45 days", and what she takes. It is filled
  in from the days she noted, and it says when something came mostly in the week before a period or
  during one.
- **It counts and never explains.** No cause, no diagnosis, no weight, no calories, nothing about
  birth control or getting pregnant. One day of something is left out, apart from a heavy flow.
- **Questions to tap.** The ones from her own days come first, and the first three are on the page
  to start with: three months without a period, cycles under 21 or over 35 days, headaches
  that follow her period, hot flashes on many days. Then the ones for her stage, and three that fit
  any visit. She can write her own.
- **She decides what is on it.** Every part comes off with one tap, her name included.
- **Hand it over or share it.** "Show it on my phone" opens the page by itself, large, with nothing
  else of hers on the screen. Share makes a PDF on the phone. In the Spanish app the page can be in
  English, for a doctor who reads English.
- **Something that shouldn't wait** is said above the page: a headache or swelling while pregnant,
  or bleeding after a year without a period. A hard line in her own words brings up 988 and Find
  support.
- **After a pregnancy ends,** only the date of her last period shows, with nothing around it that
  would tell. After a birth, earlier periods and signs stay off. With a new baby the page doesn't
  ask why she sleeps badly, and if she has felt low, that question comes first.
- **The day of the visit** brings a reminder at 7pm the evening before, which only says that a
  visit is tomorrow. It is the same day the food report uses, and it can be three months out.
- **Ways in:** the Health tab, under "When to call your doctor" on each help page and in cycle
  mode, and Coach, who answers "I'm seeing my doctor Friday" with it.

What it rests on: ACOG on what is typical (21 to 35 days between periods, up to 7 days each) and on
what to bring to a visit, womenshealth.gov for the first day of the last period, and the AHRQ for
choosing three questions. A doctor or midwife should read the questions before launch (LAUNCH.md).

Women, anyone who'd rather not say, and anyone who turned on the check-in or cycle mode see it.
Men see no change.

Private: what she writes stays on the phone (`net-ai/visit/v1`) and goes with the account, along
with the PDFs. No usage event says that the page was opened, filled in or shared; when Coach's
button opens it, that counts as a page of help and no more. The rules are in `core/visit.ts`.

## Part 12: why do I feel like this?

On a rough day, what helps first is knowing it isn't for no reason. The app already had her nights,
her stress, her cycle and her meals, each on its own screen. This page puts them next to how she
feels today.

- **One tap on a rough day.** After a low answer, the check-in on Today and in Foods for today has a
  button: Why do I feel like this? On a good day it isn't there. The pages for feeling tired and for
  stress and sleep lead to it too, and so does Coach, who answers "why am I so tired?" with it.
- **What feels off** starts on her lowest answer: tired, low, stressed, tummy trouble or slept badly.
  She can tap another.
- **What may be behind it:** up to three things she noted herself. A rough night (or several), hot
  flashes, a period, a heavy day or the days before one, stress, nothing logged yet or a long time
  since a meal, late caffeine or a drink the day before, a hard workout, little water, iron or fiber,
  a pregnancy or a new baby, the days after a weekly shot. Each says what is common, with "may" and
  "often".
- **Her own days next to it.** From ten check-ins on, a clue is held against her last 60 days: low
  energy on 7 of 8 days like this, and on 3 of 16 others. It shows only when both sides have at least
  four days and the difference is clear. When there are at least seven on each side and no difference
  to speak of, that clue steps back to "Less likely today". A day that can't say is left out: no
  meals logged isn't the same as no wine.
- **She has the last word.** "Not this time" puts one away and brings the next. Said three times more
  often than "Sounds right", a clue waits behind the others.
- **One small thing** that fits the clue, the feeling and the time of day: lie down for ten minutes,
  three slow breaths, something with iron. Doing it adds a flower to the week's bouquet.
- **When to call a doctor** for that feeling, with her page for the visit. After several heavy days,
  people to talk to come first. A headache or swelling while pregnant is said above everything.
- **When nothing stands out,** it says so, says she did nothing wrong, and says what it often is.

It never names a condition, never says that something causes something, and never points at eating
less: a long time without food is a reason to eat.

What it rests on: ACOG and MedlinePlus for the days before a period, womenshealth.gov for sleep,
hormones, pregnancy and iron, the NHS for when tiredness is worth a visit, the NIMH for low mood that
lasts two weeks, the Sleep Foundation for caffeine and alcohol, the APA and Harvard Health for stress
and the tummy. A doctor should read it before launch (LAUNCH.md).

Men see no change unless they turned the check-in on.

Private: what she says about a clue stays on the phone (`net-ai/why/v1`). The page is worked out
there each time and isn't kept, and no usage event says that it was opened. When Coach's button opens
it, that counts as a page of help and no more. The rules are in `core/why.ts`.

While checking that it goes with the account, a gap turned up: after Delete account, the day's water
glasses, the level, the badges shown and the reminder times stayed on the phone. Now everything saved
for the account goes, and `tests/ui/deleteAccount.test.tsx` reads the names from the code, so a new
one is checked by itself.

## Part 13: dinner is handled

"What's for dinner?" comes back every day, and it is often one person who has to answer it. This page
answers it.

- **The table, once.** How many grown-ups and kids, whether one is 1 to 3 or picky, what the kids always
  eat, and what someone can't have. After that it is one tap.
- **One tap decides.** 33 dinners are ranked for tonight: nothing anyone at the table can't have, nothing
  risky while pregnant, nothing heavy or spicy on an upset day, what fits how she feels, iron, calcium or
  fiber when the week is short on it, what the kids know, and not what they had lately. "Something else"
  brings another each time. 20 minutes or less, or no cooking, are one tap too.
- **Six new dinners** families know: meatball spaghetti, quesadillas, sheet-pan fajitas, stuffed sweet
  potatoes, breakfast for dinner, and chicken noodle soup. They show only here, so nobody else's ideas change.
- **Amounts for the table,** the way a kitchen says them: 1 1/4 lb, 3 cloves, half a lemon. A kid counts as
  half a plate. The food she logs is still one plate, and the cookbook keeps the recipe as it was written.
- **The kids' plates.** For each dish, how to plate it for a child without cooking twice, something they
  already know, and for ages 1 to 3 what to cut small. No numbers for children, and nothing about how much
  they should eat: she picks what goes on the plate, they pick how much.
- **What you need.** Tick what's at home and the rest goes on the shopping list. Oils, spices and dry goods
  stay ticked. Another dish, or a night off, takes the old one's things off the list.
- **Good to know:** what to start first, when meat is done, two pans for a crowd, how long it keeps.
- **Send it** to whoever is cooking: the dish, the amounts and the steps, and nothing about her day.
- **Where it is.** Since Part 14, the Tonight page of "What should I eat?". On Today from 2pm to 10pm until dinner is decided or logged, in Foods for today, and on
  the week's plan, which now fills, shops and cooks for the whole table. Coach answers "What's for dinner?"
  with it, and "My kid won't eat anything" with what helps and when to call their doctor.

What it rests on: the Ellyn Satter Institute for feeding children without pressure (its own method, not
independent research), the CDC, the AAP and WIC for choking under 4, and the USDA for temperatures and
the fridge. A pediatric dietitian should read the kids' plates before launch (LAUNCH.md).

Men see no change unless they turned the check-in on.

Private: the table, what the kids eat, what someone can't have and what is at home stay on the phone
(`net-ai/dinner/v1`), and go with the account. The one thing counted is that a dinner was planned, as it
was before. The rules are in `core/dinner.ts`, the amounts in `core/dinnerAmounts.ts`.

While testing Coach with this, a gap turned up: "I haven't eaten in 3 days" got a food idea. Now it gets
the caring answer and the way to someone to talk to, in both languages.

## Part 14: what should I eat?

The app had seven places that answered this one question: What fits next, Cook this, Meal ideas, Plan
your week, Dinner is handled, Eating out and the cookbook. A tired person shouldn't have to know which.
Now Today has one gold button, "What should I eat?", and one page behind it with four ways to ask.

- **Now.** One dish for the meal of the hour, or a snack between meals. It starts with the dishes Today's
  check-in already shows, so the pages agree, and says why: how she feels, or how far it gets her on
  protein. "Something else" goes to the next, twelve or so before it comes around. A dish she planned for
  this meal comes first. A tempo is offered only when it narrows the dishes down.
- **Tonight.** Dinner is handled (Part 13). With the table known, opening the page is the tap: dinner is
  picked as it opens. The kids' plates, the shopping list and the cooking tips open in place.
- **This week and Eating out.** The two pages the app already had, under the same title.
- **Which one opens.** Tonight at dinner time, once it knows the table and until dinner is logged. Now the
  rest of the day. While dinner waits on Tonight, Now answers with a bite before it.
- **Under the answer:** her usuals, logged again in one tap, then every recipe, Meal ideas and the
  cookbook. Nothing was taken away. The Cook this card and the week's link moved here from Today.
- **Numbers off** takes the grams and calories off the usuals too, here and in Log food.
  "Protein only", and a stretch of days that ran light on food, keep the calories off this page as on Today.

The dishes come from the app's own recipes, so it answers at once, offline, and uses none of the day's AI.

Men keep Today as it was, with "What fits next?" and Cook this, unless they turned the check-in on.

Private: the page is worked out on the phone each time. No usage event says it was opened, which page was
picked or what it answered. The rules are in `core/eat.ts`, the dishes in `src/eat/dishesNow.ts`. An old
link to `/dinner` lands on Tonight.

## Part 15: the first week, open from day 1

A new account used to get the app a piece a day: the coach on day 3, recipes on day 5. Someone who comes
because she's tired today shouldn't have to wait until Wednesday to be helped. Now everything that helps is
open from the first minute, and the week is a tour that points at one thing a day.

- **Her tour:** her first meal, Dinner is handled, Ask Coach, Today's gift, Craving Flip, Why do I feel like
  this? (by then it has a few check-ins to go on), and trophies with Week Wrapped.
- **Only the games wait**, for day 4 and day 7, and either can be opened early. "I know my way around, hide
  this" puts the tour away.
- **No low numbers on day 1.** Before the first meal there's no score, no empty garden and no zeros. After it, a
  new account's health score waits until there are three days with a meal: it looks at the last seven, so on
  day 1 it could only have come out low, however well she ate.

Men's first week works the same way, with Cook this and Food and feel in place of the two pages they don't
have. What someone tried stays on the phone (STAGE54.md).

## Part 16: one thing a day

Three small wins, a weekly challenge, stickers, levels and badges were five things to keep up with, and a
woman with a full day doesn't need five more. Now there's **Today's gift**: one small thing, picked for how
she is today, and a gift with a food card inside when it's done. On a hard day it only asks for something
small, while she's expecting it never asks for a workout, and a day without one costs nothing. Everything
she has earned is still hers, on one page called Rewards (REWARDS.md).

## Part 17: test this for 7 days

"Why do I feel like this?" gives her a guess. This lets her find out: she picks one small change, does it for
a week, and her own check-ins say how those days felt next to the ones before. It takes the place of the Food
and feel lab for everyone with the check-in, so there is one place for "what helps me" and not two.

- **It starts from a guess.** A clue a week can settle has a button, Test this for 7 days, with one to three
  small changes that fit it: in bed 30 minutes earlier, last caffeine before 2pm, a cooler bedroom, small meals
  more often, asking someone for one thing. When no clue can be tested, she starts from the feeling. Iron (it
  builds over weeks) and a period (it passes by itself) are never offered as a test.
- **Every change adds something or is kind.** None is about eating less. Walks are left to her doctor while she
  is expecting, and on several heavy days in a row no test is offered: people to talk to come first.
- **While it goes:** the day and one tick, on Today under her answers and on the page itself, with seven faces for
  how each day felt. What she already logged (a meal, a workout, a slow breath) ticks itself, and she can change
  any day. One quiet phone note a day if she wants it, which never says what it is about.
- **The answer** opens with a tap: Looks like it helped (a flower opens), A little better, No clear difference,
  It did not help this time, or Too soon to say. Under it, every check-in is a dot, before and during, with a
  line for the average. "7 more days" when a week couldn't settle it.
- **Then it's remembered:** the clue says what she found the next time, and What helps you keeps every test, the
  experiments from the old lab and what her better days share.

How it stays honest (`core/weekTest.ts`):

- The day she asked isn't counted. People ask on a bad day, and most days after a bad one are better anyway.
- With fewer than four check-ins from the two weeks before, a few normal days come first, and then it starts by
  itself.
- "Helped" needs a rise of at least 0.6 on the 1 to 5 scale that is clearly bigger than her days' own ups and
  downs. From 0.4 it's "a little". It takes four check-ins on each side and four days done to say anything.
- If her period was closer on one side than on the other, it says so, and it warns her before she starts.
- Still low on half her days, before and during: the line about when to call a doctor, and her page for the visit.

What the changes rest on: the NHS, the Sleep Foundation and the National Institute on Aging (sleep, caffeine,
warm nights), ACOG (small meals while pregnant) and the APA (stress). A doctor should read them before launch
(LAUNCH.md).

Men see no change: the Feel check and the lab are where they were, unless they turned the check-in on. An
experiment that was going in the lab can be finished.

Private: the tests stay on the phone (`net-ai/week-tests/v1`) and go with the account. Coach doesn't see them, and
no usage event says that one was started, stopped or finished.

## Part 18: Progress starts with a sentence

Progress opened with numbers and charts, and she had to work out what they meant. Now it says it: one sentence
about her last seven days, one next step, and only then the numbers.

- **The sentence** says the thing most worth hearing: a feeling that went up, one that was good on most days, or
  what she did on most days (a minute for herself, protein, moving, showing up). The days it's true for are drawn
  under it: a small flower a day in the blush look, a gold mark in the marble one, her own faces for a feeling,
  the week's bars for protein.
- **It meets the week she had.** A heavy one says she still took care of herself, a break says she came back, and
  a quiet one says that is okay. A first week has its own words.
- **One next step**, with the page's one gold button. Food first when her days ran light; "Why do I feel like
  this?" and Find support in a heavy week; her 7-day test when it's going or done; one small change when a
  feeling was low all week; otherwise the same next thing the Health score would say, so the two never disagree.
  When today has it all, it opens Week Wrapped.
- **Also this week** has the other numbers, never the one the sentence said, never a zero, never one on its own.
  A chart with nothing in it isn't drawn, and between streaks the best streak shows instead of a zero.
- Sharing is a row at the end now. On Moves, the gold button logs a workout.

How it stays honest (`core/weekStory.ts`):

- It never says a week had less than the one before, or what was missing from it.
- "Better than the week before" uses the same test as her 7-day answers: four check-ins on each side, a rise
  clearly bigger than her days' own ups and downs, and a week that was at least okay.
- While her days run light, moving is never what it praises and food is the only step. With numbers off, protein
  is never the sentence.

Men get the same page in the sporty words, without feelings or kind days unless they turned the check-in on.

Private: the sentence and the step are worked out on the phone from what's already there. Nothing new is kept,
sent or counted.

## Part 19: Moves for her stage

A pregnancy, the first year with a baby, and perimenopause and after each have workouts of their own. She opens
"Moves for you" and one is ready: put together on the phone from where she is, how today feels, what she goes easy
on (knees, back, hips, wrists, leaks, thin bones, a C-section) and what she has at home. It says why it looks the
way it does.

- **Nine stages** (`core/stageMoves.ts`): the three trimesters, "not sure where she is", the first six weeks, to
  twelve weeks, the rest of the first year, periods still coming, and periods over. About 65 moves
  (`core/stageMoveList.ts`), each marked with what it asks of a body, and each stage leaves some of that out.
- **Pregnant:** nothing on her belly, no jumping; from the second trimester nothing flat on her back and no
  crunches. **After a birth:** getting stronger waits six weeks, crunches and jumping wait longer. **Perimenopause
  and after:** strength with a day between, balance and firm steps; no hops once periods are over.
- **A yes comes first.** While she's pregnant and for twelve weeks after a birth it asks whether her doctor or
  midwife said exercise is fine. Until then it only loosens up, breathes and walks. A yes for the pregnancy isn't
  a yes for the birth.
- **A headache or swelling** noted today while she's pregnant means a call to make, not a workout.
- **A hard day** (a bad night, low energy, queasy, sore) makes it softer and shorter.
- **The AI makes three new ones** from her own words. The phone then checks every move: at the stages that ask
  first only moves it knows get through, and one that doesn't suit her is swapped before she sees it.
- **When to stop** is on the page and a tap away in the player.
- **A drawing of every move** (`src/art/moveArt.ts`): one woman in gold line, doing it at a pace to follow, with a bump
  from the second trimester on. A small one stands in each row, a tap opens it moving above its words, and the player
  has it big over a countdown. She's drawn on the phone, so it works with no connection. An AI move is drawn only when
  it's exactly one the app knows. With Reduce Motion there are two still ones: the start, and where it goes.

Where it is: with her baby rows on Today, a row of its own on Today in perimenopause, on both help pages, and on
"Log a workout". Not on Today in the first week after a birth, or weeks past a due date. Men, and women without one
of these stages, have the workouts they always had.

It never talks about losing weight, getting a body "back", or how she should look.

What it leans on: ACOG (exercise in pregnancy and after a birth, and when to stop), the NHS and MotherToBaby (not
lying flat on the back), the 2025 Canadian postpartum guideline, the 2019 UK guide on running after a birth, and
the UK consensus "Strong, Steady and Straight" with the International Menopause Society's leaflet for bones. A
doctor and a pelvic floor therapist should read it before launch (LAUNCH.md).

Private: her answers stay on the phone (`net-ai/move/v1`) and go with the account. The AI gets the moves to leave
out, what she has at home and what she typed, never her stage or her dates (the server already knows when her plan
says pregnant or breastfeeding). A finished workout is saved under a name that says nothing about her stage. The
only usage event is the one the app already had for making workouts.

## Part 20: Meals for her stage

The same women get food made for where they are. "Meals for you" opens on a day of four plates that's ready: breakfast,
lunch, a snack and dinner, put together on the phone, each saying why it's hers. She can look at tomorrow, ask for
another idea for any meal, put it all on the shopping list, or have the AI make something new.

- **What each stage asks more of** (`core/stageMeals.ts`, `stageNutrients`): folate, choline and iron early in a
  pregnancy, then iron, calcium, choline and fiber; iron, choline and fiber after a birth, choline and calcium while
  she breastfeeds; protein, calcium and fiber in perimenopause and after. How much is the National Institutes of
  Health's amount for her age and stage (`stageAmounts`).
- **30 dishes of its own** (`core/stageDishes.ts`), in English and Spanish, beside the ones the app had. They only
  turn up for women in these stages. All of them are cooked through or safe cold, with nothing raw or smoked.
- **What a dish brings** is worked out from the USDA's figures for every ingredient (`scripts/foods/dishParts.ts`,
  then `npx tsx scripts/build-dish-nutrition.ts <folder with the SR Legacy CSV files>`, which writes
  `core/dishNutrition.ts`). Foods that are often fortified are counted plain, except bran flakes, which say so.
- **How the day is chosen** (`herDay`): out of everything that suits her, the four that together bring the most, answer
  today's check-in, don't repeat themselves or yesterday, and are a real day of food (about 1,800 calories, which she
  is never told). Fish two or three times a week, as the FDA says. Not beans at every meal.
  In perimenopause nothing spicy, until her own days say spicy makes no difference to her hot flashes.
- **Leave out for now:** strong smells, hot food, meat, chicken, eggs, fish, dairy, spicy food, standing at the stove.
  One tap, and the whole app leaves it out until she taps it again: Today, "What should I eat?", dinner, Coach's
  moves and the widget. For the hard first weeks there are dishes that need no stove and hardly smell.
- **It stays the way she saw it** all day, unless how she feels or what she leaves out changes. A dish from her own week
  or tonight's dinner has its place in it, and dinner is one her whole table can eat.
- **The same dish everywhere:** her plate comes first on Today, "What should I eat?", Foods for today and Tonight.
- **The bars** say "All of your day" or "About half your day" and why it matters now. The milligrams are small print,
  gone with Numbers off. Under them it always says: "A start, not a limit. Eat more whenever you are hungry."
- **The AI** hears a meal and foods from a fixed list. The phone then leaves out what she doesn't eat, can't face or
  shouldn't have while pregnant, and says what each dish brings from its ingredients, without a number.

Where it is: with her baby rows on Today, above her moves on Today in perimenopause, on both help pages (in place of
the three dishes there), on Foods for today and on "What should I eat?". Men, and women without one of these stages,
see what they always saw.

It never talks about eating less, about weight, or about replacing a prenatal vitamin or a doctor's advice.

What it leans on: the NIH Office of Dietary Supplements (iron, calcium, folate and choline for pregnancy,
breastfeeding and by age), ACOG (healthy eating during pregnancy), the FDA and EPA's advice on fish, and USDA
FoodData Central. A dietitian or midwife should read it before launch (LAUNCH.md).

Private: what she leaves out and the plates she picked stay on the phone (`net-ai/her-meals/v1`) and go with the
account. The AI never gets her stage, her dates, how she feels or what she leaves out (the server already knows when
her plan says pregnant or breastfeeding). Nothing new is counted: only the events the app already had for meal ideas.

## Part 21: Your gentle week

One page that ties Part 19 and Part 20 together: seven days on one gold thread, each with its moves and its dinner. A
tap opens a day right there, with its four plates and the one reason it looks that way.

- **The rhythm** (`moveOn` in `core/stageMoves.ts`): two days of moving, then one of rest. Two strong days in any seven
  while she's pregnant or has a baby, two or three in perimenopause and after, never two in a row. In the first two
  weeks after a birth it's every other day at most, and in the first week all of it is rest. Until her doctor or
  midwife says yes, everything is soft. A hard day has the soft workout, and a headache or swelling means a call.
- **Nothing is owed.** Each day only looks back at what she really did. Move on a rest day, or rest on a strong one, and
  the days after simply move along: a day that went another way never makes the next one harder. The page doesn't
  count days, keep a row going or say that anything was missed.
- **Rest this day instead / I would rather move:** one tap on any day, and the rest of the week follows.
- **Plates that go with the day** (`kind` in `core/stageMeals.ts`): a strong day has about 10 to 20 grams more protein,
  a day of rest takes about a third less time in the kitchen, and what her stage asks more of stays the same.
- **No dinner twice in three days** (`lately`): lunch and dinner know what the days before had, on every page.
- **Shop for the next 3 days:** the food for every plate as one list (`core/oneList.ts`), where the same thing adds up
  to one line in amounts a store sells ("1 lb chicken breast"), with dinner for everyone at her table. Three days,
  because fresh chicken and fish keep only a day or two in the fridge. The rest of the week is one more tap, with a
  word on freezing. What Meals for you already put on the list isn't bought twice.
- **The same everywhere:** today and tomorrow are the very same moves and plates as on Moves for you and Meals for you.
  Moves for you says so on a day of rest, and still has something soft there.

Where it is: a small strip of seven days under her moves on Today, and a row on Moves for you and Meals for you. Men,
and women without one of these stages, see what they always saw.

What it leans on: ACOG and MotherToBaby (about 150 minutes a week in pregnancy, spread over the week), the 2025
Canadian postpartum guideline (building up slowly after a birth), the International Menopause Society (strength on two
or more days a week), the American College of Sports Medicine and the Academy of Nutrition and Dietetics (protein
after exercise), and the USDA (how long fresh food keeps). The same professionals who read Parts 19 and 20 should read
this one before launch (LAUNCH.md).

Private: the days she'd rather rest or move are kept with her moves (`net-ai/move/v1`), and what's on the list with her
plates (`net-ai/her-meals/v1`). All of it stays on the phone and goes with the account. Nothing new is counted.
