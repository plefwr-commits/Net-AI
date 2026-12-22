# Net AI: Stage 43, Plant garden and fiber

Every earlier rule still applies (SPEC.md through STAGE42.md).

Big apps count calories and protein. Almost none notice what helps most and is easy to
add: variety and fiber. Stage 43 makes eating more kinds of plants a game you can see
grow, and gives fiber its own place next to protein. Both are about adding, never about
eating less.

## The plant garden

Every different plant eaten this week grows a flower in a garden of 30 plots. That
covers vegetables, fruit, beans and lentils, grains, nuts and seeds, and herbs and spices.
Each plant counts once a week. The week starts Monday, and the garden starts over each week.

- **Plant garden screen** (`/garden`, slides up from the bottom):
  - A hero with the week's count rolling up, its stage (**Seeds**, **Sprouting** at 10,
    **Budding** at 20, **Full bloom** at 30) and a bar with ticks at each stage.
  - The bed. Each flower is drawn in its group's color. Flowers grow in with a wave, one
    after another, and sway together. Past 30, more plots open for bonus flowers.
  - Tap a flower to see when you first had it this week and in which meal, and how many
    meals had it.
  - Six group chips show the count for each group.
  - **Fiber today**: grams against your fiber target, with a bar and the meals it came
    from, highest first.
  - **Easy adds**: three plants you haven't had this week, each with one simple idea.
    **Add to list** puts it on the shopping list (Stage 18), and the card then says
    **On your list**. They change each day and skip anything you avoid (a nut allergy
    also rules out peanuts, soy rules out edamame, gluten rules out wheat, barley and rye).
  - **Past weeks**: the last three weeks as bars, with your best marked.
  - With Reduce Motion on, the garden is simply there, with nothing growing in or swaying.
- **On Home**:
  - Two pills sit under the protein line: **Fiber** (grams against the target, with a
    green bar) and **Plants** (this week's count). Both open the garden.
  - The Now feed gets a **garden card**: a small garden, a line for the stage, and one
    plant to try next. It comes after the cook card in the morning and evening, and
    after the quests at midday and night.
  - Logging a meal with plants the week hasn't had floats a **+2 new plants** chip
    next to the protein chip.
  - Reaching 10, 20 and 30 plants each gets a celebration card once (with your name,
    if you set one). The first look on a phone is the baseline, the same as quests.

## Fiber

- **The target is 14g for every 1,000 calories your body uses**, between 21g and 38g
  (the US Dietary Guidelines' rule). It uses maintenance calories, so a plan to lose
  weight never lowers it. Pregnancy and breastfeeding get at least 28g.
- Fiber is an estimate. It comes from the AI's estimate when there is one, from the
  package label for a barcode, and otherwise from the plants found in the meal. Juice
  keeps its fruit as a plant but gets little of its fiber.

## Where plants and fiber come from

- **The name, always.** A list of 145 plants (with their other names) and 51 dishes is checked against
  each meal's name. A dish like "pizza", "chana masala" or "burrito bowl" counts as its
  plants. Longer wordings win ("sweet potato" over "potato"), and "veggies" counts once.
  This runs on the phone, so every meal logged before this stage counts too.
- **Photo scans and Talk to log**: Claude now also gives fiber and the plants it sees,
  in plain words, which the phone matches to its list.
- **Recipes**: Cook this, the cookbook, Plan your week, recipe links, meal ideas, What
  fits next, Ask Coach recipes and the coach's next stop pass their ingredients, so a
  recipe's plants count even when its name doesn't say them.
- **Barcodes**: the package's fiber, when Open Food Facts lists it.
- **Your usuals** carry their plants and fiber when you log them again.

## Database

`20270101000100_stage43_plants_fiber.sql`:

- `meals.fiber_g_per_serving` (0 to 200) and `meals.plants` (at most 16 keys, each 1
  to 40 characters, no gaps). Both are optional. They are filled in only when the AI or
  a recipe gave something the name alone can't tell.
- `home_snapshot` sends both back with recent meals.
- New events: `garden_opened`, `garden_stage`.

Until the database update reaches the live server (Stage 41's GitHub secret), a meal
that has plants or fiber saves without them. The server says the column is missing,
and the phone saves the meal again without those fields. Nothing is lost, because the
phone finds the plants in the meal's name.

## Tests

- `tests/core/plants.test.ts`: finding plants in names and ingredients, dishes,
  "veggies", juice, the fiber target (including pregnancy), the week's garden, stages,
  fiber per day, and easy adds (rotation, allergies).
- `tests/db/stage43.test.ts`: the new columns come back with Home, impossible values are
  refused, and the events are allowed.
- `tests/app/outbox.test.ts`: plants and fiber are sent only when present, and a meal
  saves without them on an older server, which hands them to the phone.
- `tests/ui/mealExtras.test.tsx`: the plants and fiber an older server had no place for
  stay on the phone (`src/meals/mealExtras.ts`) and come back with Home.
- `tests/app/logFoods.test.ts`: photo guesses and barcodes carry fiber and plants, and
  an older server's answer is still fine.
- `tests/ui/garden.test.tsx`: the garden screen (flowers, groups, detail, fiber, easy
  adds to the shopping list, avoided plants never suggested, past weeks, empty and full
  bloom, motion on).
- `tests/ui/home.test.tsx`: the pills, counting at once when a meal is logged, the
  garden card, the 10-plant celebration (once, and not on first load), and the +1 new
  plant chip.
- `tests/ui/logFood.test.tsx` and `tests/ui/voice.test.tsx`: Claude's plants and fiber
  are saved with the meal.
