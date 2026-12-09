# Net AI: Stage 48, recovery days and the muscle streak

Every earlier rule still applies (SPEC.md through STAGE47.md).

After a short night or a hard workout, hunger and cravings run higher. Most apps treat
that as a slip to fight. Stage 48 does the opposite. On a **recovery day**, Home says
plainly that hunger is normal today and gives a three-part **recharge** to fill:
- a protein-packed meal
- fiber with a meal
- half the day's water

It also gives two steady-energy dishes to cook.

Muscle needs two things on the same day: a strength workout and enough protein. The new
**muscle streak** counts the weeks that have two of those days.

Nothing about either leaves the phone, not even as an analytics event. Every part of
both rewards adding something: food, water or a lift. Nothing rewards eating less.

## When a day is a recovery day

| Reason | When | Title on Home |
| --- | --- | --- |
| Short night | Last night was more than an hour under what they need (under 6 hours for most adults) | Short night. Time to recharge. |
| Rough night | They rated last night 1 or 2 of 5, whatever the hours | Rough night. Easy does it. |
| Hard workout | Today's or yesterday's training adds up to 30 hard minutes, or an hour at a steady effort | Big workout. Refuel day. |

- **Where the night comes from.** First the morning check-in (hours and how it felt).
  With no check-in, it uses last night from Apple Health or Health Connect, which gives
  hours only and so never makes a rough night.
- **How hard training counts.** An easy minute counts half, a moderate one once, a hard
  one double. A day at 60 or more is a hard day, so two sessions can add up. Two days ago
  is too long ago.
- **A short night is not also called rough.** A day can have a night reason and a
  workout reason. The title follows the first one.

## The recovery card on Home

On a recovery day the card sits right after the cycle card in the Now feed, so it leads
the feed most of the day.

- **A blue-to-aqua badge** (a moon after a night, a barbell after a workout, a gold bolt
  once recharged), the "RECOVERY DAY" kicker and the title.
- **Why, in chips**: "5 hours of sleep" (to the nearest half hour), "A rough night", or
  "60-min strength workout yesterday".
- **The normal line**:
  - After a night: "Hunger and cravings often run higher after a short or rough night.
    That is normal today, not a slip."
  - After a workout: "Hunger often runs higher after a hard workout. Your muscles are
    rebuilding, so feed them well."
- **The recharge battery.**
  - Three cells, left to right: protein (orange), fiber (aqua) and water (blue), with
    "0 of 3" above it.
  - Each cell fills like a charge bar when its part is done. On first show they fill one
    after another.
  - All three in: the rim and cap turn gold, a bolt lands on the cap, the battery pops,
    and a gold glow breathes around it.
  - With Reduce Motion on, the cells jump to their level and nothing pops or breathes.
- **What fills each cell**:
  - Protein: any meal today with 25g of protein or more.
  - Fiber: any meal with 6g of fiber or more.
  - Water: half of today's glasses, rounded up.
- **Three part chips** under the battery, filled in their color once done. Tap the
  water chip to add a glass. The glass that reaches half buzzes and chimes.
- **Recharged!** The first full battery of the day buzzes, chimes and throws confetti:
  "Recharged! Steady energy for the rest of today." Seen again later the same day, it
  just says "Recharged!".
- **Steady energy for now**: two of the app's dishes for this meal with the most
  steady-energy foods (oats, beans, lentils, eggs, yogurt, salmon, tofu, berries and so
  on). Protein breaks ties.
  - They fit the person's eating style, the foods they avoid and their practices.
  - Each shows its protein and minutes, and "Cook" opens Chef mode.
  - With numbers off, only the minutes show.
- **One tip**: "Tonight, an earlier wind-down sets up a better tomorrow." after a night,
  or "Protein spread across the day helps your muscles rebuild." after a workout.

## The muscle streak

- **A muscle day** is a strength workout plus the protein target on the same day.
  Protein uses the reward grams, so editing a portion up later never makes one.
- **A locked week** (Monday to Sunday) has two muscle days or more.
- **The streak** is locked weeks in a row. This week counts once it's locked. Until then
  the streak still stands from last week.
- **Kept on the phone.** The phone only holds about five weeks of meals and workouts, so
  every locked week it sees is kept (about two years of them). The streak and the best run
  outlast the data.

### Who sees it

- **The streak card**: anyone who has logged a strength workout in the last 4 weeks, or
  who has a streak going.
- **An invite** for those it matters most to, before they've lifted lately:
  - 40 and up: "Two strength workouts a week, each on a day you hit your protein, build
    and keep muscle. It matters more with every year after 40."
  - On the GLP-1 companion: "On a GLP-1 medicine, strength workouts and protein are what
    protect your muscle. Two muscle days a week is the aim."
  - Never while pregnant or breastfeeding. Their streak still shows if they lift.
- **Everyone else** sees nothing until they log a strength workout.

### The streak card on Home

It sits right after the quests.

- **An orange-to-gold barbell badge.** On a muscle day it does reps, with a lift, a
  squeeze and a pause. With Reduce Motion on, it stays still. It turns gold once the
  week is locked.
- **The streak**: "3-week streak" in orange, or "Start your streak". Under it, "Best: 4
  weeks" when the best run is longer.
- **This week**: seven days, Monday first, each with its weekday letter.
  - A muscle day is a full orange disc with a barbell.
  - A lift alone gets an orange ring.
  - Protein alone gets a soft orange dot with an egg.
  - Today is ringed.
  - Each day reads "Monday: muscle day" (or "lifted", "protein hit", "not yet") to a
    screen reader.
- **The count**: "1 of 2 muscle days this week", then "Week locked in" (in gold) at two.
- **What today still needs**:
  - "You lifted today. 82g more protein makes it a muscle day." (or without the grams
    when numbers are off)
  - "Protein is hit. A strength workout today makes it a muscle day."
  - "Muscle day! Lifting plus protein is how muscle grows."
- **Log a strength workout** opens Power Up with Strength already picked. It's hidden
  once they've lifted today.
- **Muscle day!** The first muscle day of the day buzzes, chimes and throws confetti. If
  it's the one that locks the week: "Muscle day! Week locked in: 3-week streak."

### On Progress

Once there's a streak card, Progress gets a **Muscle streak** section after Your moves:
- the streak and the best run
- the last eight weeks as dots, oldest first: gold with a check when locked, and this
  week ringed. Each reads "Week of Nov 23: locked in" to a screen reader.
- the rule in one line

## Ask Coach

- **On a recovery day**, Coach gets a **Recovery day** pill. A question tells it why
  (short night, rough night, hard workout). It never gets the hours or the workout.
- **With a streak**, Coach gets a **Muscle streak: 3 weeks** pill. It's told:
  - the weeks in a row
  - this week's muscle days
  - whether they lifted today
  - whether today is already a muscle day
- **Claude is told**:
  - Hunger and cravings run higher today, and that is normal, not a slip.
  - Help them eat to it with steady meals and water.
  - Never suggest eating less, and never tell them to resist, fight or push through
    hunger.
  - After a night: mention an earlier wind-down lightly at most.
  - After a workout: protein through the day plus carbs.
  - With a lift today and protein not hit, help them get there.
- **Hunger-fighting is turned away**: on a recovery day, a reply that says to resist,
  fight, ignore or push through cravings or hunger is rejected and asked again.
- **The built-in coach** (used when Claude can't answer):
  - A sleep question after a short or rough night: "After a short or rough night, hunger
    and cravings run higher, and that is normal. Steady meals with protein, fiber and
    slow carbs keep your energy even today, and water helps too."
  - A craving on a recovery day starts with "Cravings run higher on recovery days, and
    that is normal." This replaces the cycle's luteal line, so it's only said once.
  - A workout question after a lift, with protein not hit yet, starts with "You lifted
    today, so protein is the other half of a muscle day."
  - Coach now also hears "slept" as a sleep question.

## Where it is kept

These stay on the phone for each account (`net-ai/recovery/v1/<user>`):
- the locked weeks (Mondays, about two years)
- the last 14 days the recharge and a muscle day were celebrated, so each pops once

They are never uploaded, and there is no event for any of it. A glass added from the
recovery card is the same water log as anywhere else. Delete account, and signing out on
a shared phone, clear them. The privacy page's phone list says so.

## No database change

No new events, so no migration.

## Tests

- `tests/core/recovery.test.ts`:
  - recovery days (good nights, short and a little short, rough with and without a
    rating, how hard training counts, today, yesterday and two sessions adding up, both
    kinds of reason)
  - the recharge, and water rounding
  - steady-energy dishes for every meal and eating style
  - muscle days, the week strip and locking
  - keeping and cleaning weeks, the streak through this week and gaps, the best run,
    and the last eight weeks
  - what Coach is told, the prompt lines, and the hunger-fighting check
- `tests/core/feedOrder.test.ts`: the recovery card sits after the cycle card, and the
  streak after the quests.
- `tests/core/coachChat.test.ts` and `tests/edge/coachChat.test.ts`:
  - the context carries both
  - the prompt lines
  - a reply that fights hunger is asked again
  - nothing when neither is there
- `tests/ui/recovery.test.tsx`:
  - The recovery card: nothing on a good day, a short night, a rough night, a hard
    workout yesterday, filling and the water tap, the once-a-day pop, and numbers off.
  - The streak card: after a lift, numbers off, a muscle day's pop, locked weeks kept on
    the phone, a streak past the data with the best run, and the log link.
  - The invites for 40 and up and for GLP-1, and none while pregnant.
  - Progress's eight weeks.
  - Power Up opening with Strength picked.
  - Nothing is ever tracked.
- `tests/ui/coach.test.tsx`: the pills and what's sent, never the hours, and the
  built-in answers.
