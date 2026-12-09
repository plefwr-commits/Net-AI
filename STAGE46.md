# Net AI: Stage 46, GLP-1 companion

Every earlier rule still applies (SPEC.md through STAGE45.md).

More and more people take a GLP-1 medicine (semaglutide, tirzepatide and others) as a
weekly shot or a daily pill. Appetite drops, and the biggest risks become too little
protein (losing muscle), too little water and fiber, and not eating enough. Most
nutrition apps cheer for eating less, which is the wrong thing here. Stage 46 adds an
opt-in companion that does the opposite: protein first, water, fiber and enough small
meals, with a daily shield to fill.

Net AI never gives dose, timing or medicine advice. It only helps with what is on the
plate. Nothing about the companion leaves the phone, not even as an analytics event.

## Turning it on

- **Settings**: a **GLP-1 companion** switch: "For anyone taking a GLP-1 medicine, like
  semaglutide or tirzepatide. Protein first, water, fiber and small meals, with a daily
  shield. It stays on this phone, and Net AI never gives dose or medicine advice."
  Turning it on opens the companion. Once on, a link opens it again.
- **Health tab**: an entry under the lab's. Off: "On a GLP-1 medicine? Protein first,
  made easy." On: "Shield: 2 of 4 today", or "Shield up today" in gold.
- The companion screen asks **How do you take it?**: Weekly shot or Daily pill. A weekly
  shot picks its day (today to start), from Mon to Sun, and shows "Next shot day:
  Wednesday" or "Shot day is today". Picking one turns the companion on: "Companion on.
  Your shield is on Home."

## The daily shield

A quartered shield, like a coat of arms. Each quarter fills from the bottom like a
glass as the day goes:

| Quarter | Color | Done when |
| --- | --- | --- |
| Protein (top left) | orange | today's protein target |
| Water (top right) | blue | today's glasses (the Health tab's starting point: weight plus workouts) |
| Fiber (bottom left) | lime | today's fiber target (from Stage 43) |
| 3 meals (bottom right) | gold | three meals logged (little and often, never fewer) |

The first time all four are full each day, the shield pops, its rim turns gold, a check
lands on it, a gold glow breathes around it, the phone buzzes, the badge chime plays and
confetti flies, on Home and on the companion alike (once, wherever it's seen first). The
day is recorded on the phone for the week row. With Reduce Motion on, the quarters jump to
their level and nothing pops, breathes or flies.

## On Home

With the companion on and set up, its card sits right after the fullness card in the
Now feed, at every part of the day (so it usually leads):

- The small shield, "2 of 4" (or "Shield up!" in gold), and a chip: **Shot day** in gold,
  or "2 days after your shot".
- A line for where you are in the week:
  - Shot day: "Small, protein-first meals tend to sit best."
  - The day or two after: "Appetite often dips a day or two after your shot. Little and
    often still counts."
  - Later in the week: "A good day to cook a protein batch for the days after your shot."
  - A daily pill: "Same routine each day. Start with protein when you can."
- Four part chips, filled in their color when done, with a count ("30/112g", "3/10",
  "1/3"). With numbers off, protein and fiber show no grams. **Tap the water chip to add a
  glass.**
- The **tummy check**: All good, Queasy, Full fast, Heartburn, Backed up, No appetite,
  Low energy. Each tap saves. A food tip shows for what you picked, then the check folds
  to one line ("Tummy today: Queasy") with a Change link.
- Tap the top of the card to open the companion.

## The companion screen

`/glp1` slides up from the bottom.

- A blue-to-mint hero: "When appetite runs low, every bite counts."
- How you take it, and the shot day.
- **Today's shield**, big, with each part's icon on its quarter, the count, the week chip
  and note, the part chips, why each part matters ("Protects your muscle when appetite is
  low."), and "Add a glass of water".
- **This week**: seven shield dots, gold for each day the shield went up, with today
  ringed, and "3 shields up this week".
- **Tummy check**: the same chips, a tip for each, and for anything but All good the care
  line: "Strong belly pain that will not go away, vomiting, or not keeping fluids down:
  call your doctor or get care now." Then the week: "4 of 5 checks this week were all
  good" and "Came up most: queasy, 2 days".
- **Small plate, big protein**: up to three of the app's dishes for this meal that pack
  the most protein into the least food (at least 30% of the energy from protein, or the
  densest that fit you when none reach that, as with some plant-based lunches). Each
  opens Chef mode to cook along, and logs when made.
- **Strength keeps muscle**: two barbells that fill with strength workouts this week
  (Monday on), "1 of 2 this week", and a link to log one. Both: "Strength done for the
  week. Strong work!"
- The note: "Net AI never gives dose, timing or medicine advice. Your prescriber decides
  that. If side effects are strong or will not let up, call them." And **Turn the
  companion off** (what you set is kept for next time).

## Ask Coach

Only while the companion is on and set up, Coach gets a **GLP-1** pill, and a question
tells it how the medicine is taken (weekly or daily), how many days since the shot, and
today's tummy check. Never anything else.

- Claude is told: help with food only (protein first, small meals little and often,
  enough food and never less, water, fiber, two strength sessions a week); never give
  dose, timing or medicine advice and never suggest changing, skipping, moving or stopping
  the medicine; say dose questions are for their prescriber; and for strong or lasting
  belly pain, vomiting or not keeping fluids down, call their doctor or get care now.
- A reply that gives an amount ("0.25 mg") or tells them to change, skip, move, stop or
  delay the dose, shot or medicine is turned away and asked again.
- The built-in coach (used when Claude can't answer), for everyone:
  - A dose question ("Should I up my dose?", "I missed my shot") gets "Dose and timing
    questions are for your prescriber, since they know your health. I can help with
    what's on your plate: protein first, small meals, water and fiber."
  - A GLP-1 medicine by name gets the food side and the prescriber line.
  - With the companion on, a tummy question ("I feel queasy") gets that tummy tip and
    "If it gets strong or will not let up, check in with your doctor."
  - A hard moment with food still comes first, as always.

## Where it is kept

Whether it's on, how it's taken, the shot day, 30 days of tummy checks and 35 days of
shield days stay on the phone for each account (`net-ai/glp1/v1/<user>`). They are never
uploaded and there is no event for any of it (the dishes cooked from it log the same
event as Home's cook card). Delete account and sign out on a shared phone clear them. The
privacy page's phone list says so.

## No database change

No new events, so no migration.

## Tests

- `tests/core/glp1.test.ts`: the shield's parts and when it's up, three meals, the water
  starting point shared with Health, days since the shot, the week notes, the next shot,
  keeping and cleaning tummy checks, a week's summary, spotting tummy words, small plates
  for every meal and eating style, Coach's GLP-1 context, medicine names and dose
  questions as medical, and the dose-advice check.
- `tests/core/feedOrder.test.ts`: the card sits right after the fullness card.
- `tests/core/coachChat.test.ts` and `tests/edge/coachChat.test.ts`: the prompt lines
  (weekly, shot day, daily pill, the tummy, nothing when off), and a reply with dose
  advice turned away and asked again (but not when the companion is off).
- `tests/ui/glp1.test.tsx`: the Home card (only when on and set up, parts, shot day and
  days after, a glass of water, the tummy check folding, the shield going up once, numbers
  off), the companion screen (setting it up, the big shield, the week, going up there too,
  the tummy check and care line, small plates into Chef mode, strength, turning off), the
  Health entry, and that nothing is ever tracked.
- `tests/ui/settings.test.tsx`: the switch, kept on the phone with no event.
- `tests/ui/coach.test.tsx`: the GLP-1 pill and what Coach is sent, nothing when off, and
  the built-in coach's dose, medicine and tummy answers.
