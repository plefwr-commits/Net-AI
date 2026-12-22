# Net AI: made with women in mind

Every earlier rule still applies (SPEC.md through STAGE57.md, DESIGN.md). Women first,
men welcome: nothing says "for women only", and a man's app doesn't change unless they
turn these on. Six parts, one at a time:

1. **Features that help women** (this part)
2. More kindness and wellness
3. A more feminine look, to about half
4. Words and tone
5. The first screen and the store page
6. Anything still open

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
