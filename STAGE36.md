# Net AI: Stage 36, Eating out (your top protein order, wherever you are)

Every earlier rule still applies (SPEC.md through STAGE35.md).

Restaurants are where a protein day usually slips: the menu is long and nothing on it
says how much protein it has. In Stage 36, **Eating out** turns any place into a
**power order**: the orders there with the most protein, best first, each with
**power-ups** that add more (double chicken, a side of black beans, an egg on top). The
top order is already in, so logging the whole thing is one tap.

## Where are you eating? (`/out`)

Opened from the "+" menu (**Eating out**, under Just say it), from Log food (**Eating
out?**), or from the coach. Four ways in:

- **Snap the menu**: point the camera at a menu and tap Read this menu. Claude reads
  what's actually on it and picks from those dishes only.
- **Type the place**: "Chipotle", "the Thai place", "a diner". Claude knows chains and
  their menus. If it can't answer, a name that sounds like a kind of food (Taco Bell,
  Five Guys, Olive Garden) gets that kind's picks. A place it can't place at all asks
  for the kind of food and keeps the name ("Grandma's kitchen").
- **Your spots**: places you've ordered at, with what you had and the protein. **Order
  again** logs the same order in one tap; tapping the card opens that place again.
- **Tap the kind of food**: 16 tiles that pop in one after another (Mexican, Burgers,
  Pizza, Sushi, Chinese, Indian, Thai, Italian, Steak, Breakfast, Greek, Subs, Chicken,
  Coffee, Bowls, BBQ). These answer instantly from the built-in guide, no AI.

While a place or menu is read, a plate spins a ring of sparks with "Hunting for protein",
"Stacking power-ups", "Ranking your orders".

## Your power order

- The place, and where the picks came from: **Picked for you by your coach** (Claude),
  **Straight from this menu** (a photo) or **Top protein picks for this kind of place**
  (the guide).
- Each order: its name, portion, calories (only if calories are shown), why it's high
  in protein, and a protein pill. The top one wears **Most protein**; the rest are
  ranked #2, #3...
- **Power-ups** are chips on each order. Tapping one adds its protein: the pill bumps
  and counts up, and an order that wasn't in yet joins the order.
- **Add** puts an order in, or takes it out. The top order starts in.
- The bottom shows the order ("2 orders, +66g protein"), the bar from Talk to log
  ("Gets you to 94g of 112g", or "Protein target hit!") and **Log my order**.
- Log my order logs each dish as its own meal, named with its power-ups ("Chicken
  fajitas with black beans"), marked as an estimate, then goes back to Home, which
  celebrates the whole order at once. The place is saved to Your spots.
- **Snap the menu instead** and **Somewhere else** sit under the picks.

## Ask Coach knows

- "What should I get at Chipotle?", "having lunch at Panda Express", "we're eating out
  tonight": the coach answers "Eating at Chipotle? Let's build your power order..." with
  a **Power order at Chipotle** button that opens it straight away.
- Claude's answers can carry the same button, and it keeps the place you named.
- "Eat at home" or "eat at 3pm" stay meal questions.

## Fits how you eat

- The guide only shows dishes and power-ups that fit your eating style, what you avoid
  and your practices (vegan Mexican is the Sofritas tofu bowl; no shellfish means no
  shrimp power-up). When few fit, it says so and offers the menu camera.
- Claude gets the same eating style and is told to pick only what fits.

## Rules

- Power-ups only add protein. Nothing suggests skipping a side, eating less or "lighter"
  choices. The AI's text goes through the same banned-word check as every AI answer.
- Never left, remaining, budget or goal. Protein only Homes never see calories here.
- One amber button (Log my order, or Read this menu on the camera).
- Reduce Motion: no pop-in, no bump, no spin, and the reading line stays put.
- Your spots stay on the phone, per account, six at most, and are wiped by Delete
  account.

## How

- `core/eatingOut.ts` (pure, shared): the 16 kinds of food, the built-in guide (5 picks
  each with power-ups, tagged by diet and what they contain), `cuisineFor` (a place or
  chain to its kind of food), `guidePicks` (filtered by eating style, most protein
  first), `placeIn` (the place in a message to the coach), `cleanPlace`, `placeKey`,
  `lineTotals`, `orderTotals`, `lineName`.
- `core/aiSchemas.ts`: `eatingOutSpec` (0 to 6 picks, up to 3 power-ups each, protein
  can't be more than the calories allow). `prompts.ts`: `EATING_OUT_SYSTEM`,
  `eatingOutContent`. `core/aiLimits.ts`: the `eating_out` action.
- Edge Function `eating-out`: a place by name (text model) or a menu photo (vision
  model), one counted AI action, with the person's eating style. Returns ok, limit or
  fallback. `_shared/image.ts` holds the JPEG checks shared with `scan-photo`.
- Phone: `eatingOut/eatingOutRead.ts` (Claude first, the guide after; logging an order),
  `eatingOut/spots.ts` (Your spots). Screens: `screens/eatingOut/EatingOutScreen.tsx`
  (route `/out`), `OutParts.tsx` (the grid, the plate, spot cards, the menu camera),
  `PickCard.tsx`. Entries in `QuickAddSheet`, `LogFoodScreen` and the coach (`out`
  topic and action).
- Events: `eating_out_opened` (from), `eating_out_read` (via, picks),
  `eating_out_logged` (items, via). Migration
  `20261229000100_stage36_eating_out_events.sql` only adds the names.
- Tests: `tests/core/eatingOut.test.ts`, `tests/edge/eatingOut.test.ts`,
  `tests/ui/eatingOut.test.tsx`, and additions to the `coachChat`, `coach`, `quickAdd`,
  `logFood` and `aiGate` tests.

## To try it

- The web link: "+" then Eating out, or Log food then Eating out?. The kinds of food
  work right away. Typing a place and the coach's answers use Claude once the server
  steps below are done (until then a place that sounds like a kind of food still gets
  picks).
- The menu camera needs the phone app (any build since Stage 34), or a browser with a
  camera.
- Server: apply migration `20261229000100_stage36_eating_out_events.sql` and deploy the
  `eating-out` Edge Function (it uses the same `ANTHROPIC_API_KEY` secret).
