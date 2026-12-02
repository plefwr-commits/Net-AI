# Net AI: Stage 22, plan your week

Every earlier rule still applies (SPEC.md through STAGE21.md).

## Your week (`/week`)

- Breakfast, Lunch or Dinner, then the next seven days (Today, Tomorrow, then
  "Friday, Dec 4"), each with its planned dish or "Add a dish".
- **Fill my week** (the amber button while any day is empty): a dish for every empty
  day, never the same one twice in the week (`core/weekPlan.ts`). Cookbook favorites
  go first (most cooked first; not for breakfast), then built-in recipes in the user's
  diet and focus with the proteins the app learned they love up front. Lunch and dinner
  share their recipes, and the built-in ones start somewhere different each day.
- Each dish: its protein and minutes, **Cook it** (Chef mode; cooking it through logs
  the meal and turns the day gold, "Cooked!"), **Swap** (the next dish not already in
  the week, shown only when there is one) and an x to take it off. An empty day opens a
  short list: from your cookbook, then quick recipes.
- "3 of 7 planned, 1 cooked" with a bar that fills gold as dishes are cooked. Every
  dish cooked: "Every dish cooked. What a week!" with confetti.
- **Shop for the week** (the amber button once every day is planned, and a link while
  some are empty): every ingredient of the dishes still to cook goes on the shopping
  list, each with its dish.

## Where

- **Home**: a "Tonight" card (or "Today's lunch" / "Today's breakfast") with the dish
  planned for the meal now, its picture and **Cook it now**. With nothing planned at
  all, a "Plan your week" link under Cook this.
- **You** tab: a "Plan your week" row with how many dishes are planned.

Kept on the phone per user (`cook/weekPlan.ts`, a week of past days kept); erased with
the account. Events `plan_filled` and `plan_shopped` (migration
`20261216000100_stage22_plan_events.sql`, applied live).
Tests: `tests/core/weekPlan.test.ts`, `tests/ui/weekPlan.test.tsx`.
