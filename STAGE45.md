# Net AI: Stage 45, Numbers off and a gentle safety net

Every earlier rule still applies (SPEC.md through STAGE44.md).

Most nutrition apps only work if you count. For some people counting is exactly what
makes food hard. Stage 45 lets anyone log with no calories or grams at all, and adds
a quiet safety net: when the logs show very little food for several days in a row, the
app turns gentle, hides calories and points to real support.

Nothing here rewards eating less. The safety net only ever adds care: more warmth,
fewer numbers, and a way to reach a person.

## Numbers off

A **Numbers off** switch in Settings, under the look section. It is kept on the phone
for each account, like sounds. Turning it on says "Numbers are off. Eat, notice, enjoy.";
turning it off says "Numbers are back." The safety net's card and the support page can
also turn numbers off.

With numbers off:

- **Home**: the orb fills toward three meals and the ring toward five plants. The
  center counts today's meals and plants ("2 meals", "3 plants today"), and the line
  under it is warm ("Two meals in. Nice and steady."). The legend says Meals and Plants.
  The fiber pill hides, and the plants pill stays. Meal rows show no calories or grams,
  just the food, its amount and, once rated, how full you felt after it ("Satisfied"). The
  +protein chip after a log, the pace card and "The app noticed" card hide too. The
  week's day orbs read out the weekday only.
- **Day sheet**: the mini orb counts that day's meals, with a warm line and no grams,
  calories or workout burn.
- **Logging**: the confirm step says "Numbers are off. Log it and notice how it feels."
  in place of calories and protein. Photo guesses show the portion only. Talk to log's
  review says "3 foods heard. Numbers are off, so just check they look right." and
  numbers each food instead of showing its grams.
- **Eating out, Grab a recipe and the coach's stop**: no calories.
- **Progress**: the protein chart steps aside for **Hunger and fullness**: "3 of 4 rated
  meals this week ended comfortable". Streaks, badges and moves stay.
- **Week Wrapped**: no protein slide, no "protein in one meal" line, and the share card
  shows meals logged in place of grams.
- **Ask Coach**: the pill says Numbers off. Claude is told never to say calories, grams
  or targets as numbers, and to talk meals, hunger and fullness, plants and feelings.
  A reply with grams or calories in it is turned away and asked again. The built-in
  coach (used when Claude can't answer) does the same: "Numbers are off, so no counting.
  Greek yogurt bowl is a filling pick right now, with protein to keep you steady."
- **Reminders**: the coach's nudges ("+42g puts you at 74g") step aside for the plain
  meal reminders, and come back when numbers do.
- Recipes still say how much protein a dish has, so you can pick a filling one. The
  switch says so.

## Hunger and fullness

With numbers off, a **Hunger and fullness** card sits second in the Now feed for 3
hours after a meal: "How was Chicken wrap?" Two rows of five bubbles:

- **Before**: Starving, Hungry, A bit hungry, Not hungry, Not at all hungry.
- **After**: Still hungry, Light, Satisfied, Full, Stuffed.

Each tap saves straight away and the bubble pops. When both rows are rated it plays a
sound and says "Noted. Listening to your body is a skill." "Satisfied" and "Full" count
as comfortable on Progress. Ratings for the last 60 days stay on the phone.

## The gentle safety net

The app looks at the last 4 full days (today never counts, since it isn't over). If 3
or more were light days, the app turns gentle. A light day has 2 or more meals and is
below the safe floor (1,200 calories for women, 1,500 for men, the same floor as the
Stage 1 nudge). One-meal days never count, because that is not enough to know.

When it is on:

- A **Go easy on yourself** card sits above the Now feed: "3 of the last 4 days ran
  light on food. Your body works best with regular meals, and you deserve that." It
  also says "Calories are tucked away for now.", with three links:
  - **Turn numbers off**: hidden if they already are.
  - **Find support**: opens the support page.
  - **I'm okay**: thanks them, then the card steps away for a week.
- Calories hide everywhere on Home, even for people who use the classic view. Protein
  leads instead.
- The under-fueled nudge from Stage 1 doesn't show on top of it.
- Ask Coach is told to be extra warm, to encourage regular meals and snacks, to never
  suggest eating less or cutting anything, and to gently suggest a doctor or the Find
  support page if they mention worry about food or their body. Coach gets a **Find
  support** pill too.

It never shows a number of calories, never says "too little", and never asks why.

## Find support

`/support` slides up from the bottom. It opens from the safety net's card, from
Settings ("Food feeling hard? Find support") and from Coach.

- **You deserve support**, with a short warm intro.
- **Talk to your doctor or a registered dietitian**.
- **Text a trained counselor**: in the US, text HOME to 741741 (Crisis Text Line). The
  link opens Messages with HOME typed in.
- **Call or text 988**: the 988 Suicide and Crisis Lifeline, for anyone in the US who
  feels in crisis or unsafe.
- **Outside the US**: findahelpline.com lists free helplines in many countries.
- **Take the numbers away**: turns numbers off right there.
- A note: "Net AI is not a medical service. If you are in danger right now, call your
  local emergency number."

Before a store launch, check that these services and their numbers are still current.
They could not be checked from the build machine.

## Where it is kept

Numbers off, fullness ratings and when "I'm okay" was tapped stay on the phone for each
account (`net-ai/calm/v1/<user>`). They are never uploaded. Delete account and sign out
on a shared phone clear them. The privacy page's phone list says so. When Coach is
asked something, it only learns that numbers are off or that it should go easy.

## Database

`20270101000300_stage45_calm.sql` only allows the new events: `numbers_off_set` (on or
off, and where from), `fullness_checked` (before or after, never the rating),
`care_shown` (how many light days), `care_action` (which link), `support_opened` (from
where) and `support_contact` (text, call or abroad).

## Tests

- `tests/core/calm.test.ts`: the safety net (3 of the last 4 full days, never today,
  one-meal days ignored, each floor, on Home's state), cleaning and keeping fullness
  ratings, when the card asks, a week of comfortable meals, and Coach's calm context and
  number check.
- `tests/core/feedOrder.test.ts`: the fullness card sits second at every part of the day.
- `tests/core/coachChat.test.ts` and `tests/edge/coachChat.test.ts`: the prompt lines for
  numbers off and for going easy, and a reply with grams turned away and asked again.
- `tests/db/stage45.test.ts`: the new events are allowed, along with every event the app sends.
- `tests/ui/calm.test.tsx`: Home with numbers off (orb, ring, center, legend, rows, orbs,
  no calories or grams), the day sheet, the fullness card saving each tap and showing on
  the meal, the 3-hour window, the safety net's card (calories hidden, no nudge, numbers
  off, support, "I'm okay" for a week, quiet with 2 light days), the support page and
  each link, confirm and Talk to log with no numbers, Progress's fullness card, and Week
  Wrapped with no grams.
- `tests/ui/calmReminders.test.tsx`: the coach's nudges have grams, and plain reminders
  take over with numbers off.
- `tests/ui/settings.test.tsx`: the switch saves on the phone, says so, and links to support.
- `tests/ui/coach.test.tsx`: the Numbers off pill, Claude told and the answer with no
  grams, the Find support pill after light days, and the built-in coach.
- `tests/ui/voice.test.tsx`: Talk to log's review with numbers off.
