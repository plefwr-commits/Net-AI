# Net AI: Stage 47, cycle-aware mode

Every earlier rule still applies (SPEC.md through STAGE46.md).

Energy, hunger and strength shift through a menstrual cycle, and most nutrition apps
ignore that. Some treat the extra hunger before a period as a problem to fight. Stage 47
adds an opt-in mode that follows the cycle instead. It shows a phase ring, foods and
moves for each phase, a symptom check with food tips, and a Coach that knows the phase.
Hunger that rises before a period is treated as normal and fed.

Phases are estimates from the dates someone taps in. They are never a diagnosis, and
never for birth control or planning a pregnancy. Nothing about the mode leaves the
phone, not even as an analytics event. While someone is pregnant or breastfeeding the
mode is paused.

## The four phases

| Phase | Color | Days (a 28-day cycle, 5-day period) | Focus |
| --- | --- | --- | --- |
| Period | orange | 1 to 5 | Iron, vitamin C |
| Follicular | lime | 6 to 12 | Protein, fresh produce |
| Ovulation | gold | 13 to 15 | Fiber, healthy fats |
| Luteal | blue | 16 to 28 | Magnesium, slow carbs |

- Ovulation is placed about 14 days before the next period, so it moves with the cycle
  length. In a 35-day cycle it falls on days 20 to 22. A phase too short to have a day is
  left out; in a 21-day cycle with a 7-day period there is no follicular phase.
- **The cycle length** starts at what they set (21 to 45 days, 28 to start).
  - Once there are two starts, the app learns the length from the dates: the average of
    up to six recent gaps between 15 and 60 days. A 90-day gap is a missed log, not a
    cycle.
  - The period length is set from 2 to 10 days (5 to start), and always ends at least 14
    days before the next period.
- **Late**: past the cycle length, the phase stays luteal, the next period "could start
  any day", and the next two weeks can't be shown. A week past that is very late, with a
  kind line: "A late period can happen for lots of reasons, like stress, travel or sleep.
  If it is very late, check in with your doctor."
- **A stale date**: after 90 days with no new start, the app stops guessing and asks for
  a fresh date.

## Turning it on

- **Settings** has a **Cycle-aware mode** switch: "Food and training tips that follow
  your cycle, with a phase ring on Home. Your dates stay on this phone and are never
  sent."
  - Turning it on opens the mode. Once it's on, a link opens it again.
  - While pregnant or breastfeeding the switch is replaced with "Cycle-aware mode is
    paused while you are pregnant or breastfeeding."
- **The Health tab** has an entry under the GLP-1 one.
  - Off: "Eat and train with your cycle."
  - On with no date yet: "Add the day your last period started".
  - On: "Day 11: Follicular", in the phase's color.
  - It's hidden while pregnant or breastfeeding.
- **The mode's screen** starts with "Add your last period". Tapping **Period started
  today**, or a day on the calendar, turns the mode on ("Cycle-aware mode is on. Your ring
  is on Home.") and brings the ring to life.

## On Home

With the mode on (and never while pregnant or breastfeeding), its card sits right after
the GLP-1 card in the Now feed, so it leads the feed most of the day.

- **A phase ring.** Four arcs in the phase colors, with the current phase lit and the
  rest dimmed. A dot sweeps around from the top to today and then breathes there. "Day 11"
  sits in the middle. With Reduce Motion on, the dot sits still on today.
- **Text next to the ring**:
  - the phase name in its color
  - when the next period is likely: "Next period in about 18 days", "Period day 3", or
    "Your period could start any day"
- **What the phase is like.** For example, luteal says "Hunger can run higher before your
  period. That is normal, so eat to it."
- **The phase's two food focus chips.**
- **Period started today** (an orange pill, not a second amber button). It shows outside
  a period, or when a period is late.
  - One tap logs the start, buzzes and chimes, and the ring sweeps back to day 1: "Saved.
    A new cycle starts on your ring."
- **How do you feel today?**
  - Choices: All good, Cramps, Bloated, Cravings, Low mood, Headache, Tired, Tender.
  - Each tap saves and shows a food tip for what was picked. For example, cramps: "Warmth,
    water and a gentle walk can help. Magnesium and omega-3 foods, like leafy greens,
    nuts, seeds and salmon, may ease cramps too."
  - The check then folds to one line ("Today: Cramps") with a Change link.
- **Before there's a date**, the card asks for one, with the button and a "Started on
  another day?" link.
- Tap the top of the card to open the mode.

## The mode's screen

`/cycle` slides up from the bottom.

- **An orange-to-gold hero**: "Eat and train with your cycle".
- **Today, big.**
  - The large phase ring with the day and phase inside.
  - The next period line, what the phase is like, and the two food focus chips.
  - Two tiles in the phase's soft color:
    - **Eat for it**, for example "Iron with vitamin C: leafy greens, beans, lentils or
      lean red meat, with citrus, peppers or tomatoes."
    - **Move for it**, for example "Strength often climbs now. A good week to push a
      lift."
- **Your period days**: a six-week calendar, Monday first (four weeks back, this week and
  next).
  - Tap a day to log a period start, and tap it again to take it back.
  - Starts are filled orange, period days soft orange, and the likely next period has a
    dashed outline. Today is ringed.
  - Days still to come can't be tapped.
  - A line confirms each tap: "Saved: your period started Nov 27" or "Took back Nov 27".
- **Lengths**:
  - Cycle length and period length, with minus and plus buttons.
  - Once the dates teach it, the cycle length shows "Learned from your dates: about 31
    days" instead of the buttons.
- **Next two weeks**: fourteen dots in the phase colors with weekday letters, today
  ringed, and a phase key. Each dot reads "Friday: period" to a screen reader. While a
  period is late: "Once your next period starts, tap it in and the next two weeks show up
  here."
- **Foods for this phase**:
  - Up to three of the app's dishes for this meal with the most of the phase's foods
    (protein breaks ties).
  - They fit the person's eating style, the foods they avoid and their practices.
  - Each opens Chef mode to cook along, and logs when made.
- **How do you feel today?**: every chip open, a tip for each pick, and for any symptom
  the care line: "Very heavy bleeding, pain that stops your day, or periods that stop or
  turn very irregular: check in with your doctor."
  - Once a symptom comes up on 3 days in one phase: "Cramps came up on 3 days, mostly in
    your period phase."
- **Your last periods**: each start with its cycle length ("Oct 23: 28-day cycle") and a
  bar, the current one first ("Nov 20: this cycle"), each with a button to take it back.
- The note: "Phases are estimates from your dates. They are not for birth control or for
  planning a pregnancy, and every body is different." Then **Turn cycle-aware mode off**
  (the dates are kept for next time). With the dates there and the mode off, one button
  turns it back on.
- **While pregnant or breastfeeding**, the screen shows only the paused note.

## Ask Coach

Only while the mode is on (and never while pregnant or breastfeeding), Coach gets a
**Cycle day 8** pill in the phase's soft color. A question tells it the phase, the cycle
day, whether the period is late, and today's symptom check. It never gets the dates.

- **Claude is told**:
  - Tie food and training tips to the phase when it fits.
  - Hunger before a period is normal: help them eat to it with protein and slow carbs,
    and never suggest eating less.
  - Never diagnose, and never talk about fertility, fertile days or birth control.
  - For very heavy bleeding, pain that stops their day, or periods that stop, suggest
    their doctor.
  - While a period is late, don't guess where they are in it.
- **Fertility talk is turned away**: a reply with it ("your fertile window", "safe
  days", "you can't get pregnant") is rejected and asked again.
- **The server double-checks**: the cycle lines are left out for anyone pregnant or
  breastfeeding, even if the phone sent them.
- **The built-in coach** (used when Claude can't answer), with the mode on:
  - A period symptom ("I have cramps", "so bloated", "migraine", "PMS") gets that
    symptom's tip, then "If it is severe or will not let up, check in with your doctor."
    A medicine question stays a medical one, and a hard moment with food still comes
    first.
  - In the luteal phase, a craving answer starts with "Cravings often rise before a
    period, and that is normal."

## Where it is kept

These stay on the phone for each account (`net-ai/cycle/v1/<user>`):
- whether the mode is on
- the cycle and period lengths
- up to 13 period starts (about a year)
- 60 days of symptom checks

They are never uploaded and there is no event for any of it. Dishes cooked from the mode
log the same event as Home's cook card. Delete account, and signing out on a shared
phone, clear them. The privacy page's phone list says so.

"Cook this" from a built-in recipe card is now one shared helper (`src/cook/cookRecipe.ts`)
used by Home, the GLP-1 companion and this mode, so they all log the same way.

## No database change

No new events, so no migration.

## Tests

- `tests/core/cycle.test.ts`: phases and how they move with the length, a phase too
  short to have a day, cleaning and keeping starts, learning the length (and skipping a
  missed log), the history, where they are now (no date, a stale date, a future date,
  day and phase, the learned length, a short cycle, late and very late), the next two
  weeks (wrapping, none while late), symptom checks and patterns, foods for every phase,
  meal and eating style, what Coach is told, spotting symptoms, and the fertility check.
- `tests/core/feedOrder.test.ts`: the card sits right after the GLP-1 card.
- `tests/core/coachChat.test.ts` and `tests/edge/coachChat.test.ts`: the prompt lines (the
  phase, the symptoms, late), a reply with fertility talk turned away and asked again,
  nothing when off, and nothing while pregnant.
- `tests/ui/cycle.test.tsx`:
  - The Home card: shown only when on and never while pregnant, the ring, phase and
    next period, logging a start, late and very late, asking for a date, and the
    symptom check folding.
  - The screen: setting it up, turning it back on, today big, the next two weeks and
    while late, the calendar, the lengths and the learned length, symptoms with the
    care line and the pattern, dishes into Chef mode, the history, paused while
    pregnant, and turning off.
  - The Health entry.
  - Nothing is ever tracked.
- `tests/ui/settings.test.tsx`: the switch with no event, and the paused note while
  pregnant.
- `tests/ui/coach.test.tsx`: the cycle pill and what Coach is sent (never the dates),
  nothing when off or while pregnant, and the built-in coach's symptom tips and luteal
  cravings line.
