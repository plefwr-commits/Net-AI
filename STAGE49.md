# Net AI: Stage 49, protein per dollar

Every earlier rule still applies (SPEC.md through STAGE48.md).

Almost no nutrition app thinks about money. Stage 49 shows **what 20g of protein costs**
on Meal ideas, Cook this and Cart Run, and adds a **cheap protein shelf**: every protein
food that suits how you eat, ranked by protein per dollar. Tap a food to set what you
pay, and every price in the app follows.

It all runs on the phone from typical US store prices. Nothing is sent, not even as an
analytics event, and there is no AI call and no server change for the prices. The words
"budget", "left", "remaining" and "goal" never appear. A pricier food is never called
bad: it's just a price.

## How a price is worked out

- **The shelf** has 33 protein foods, each priced by a typical pack (a 1 lb bag of dried
  lentils at $1.69, a dozen eggs at $3.29, 1 lb of chicken breast at $3.99, and so on)
  with its protein per 100g as sold.
- **The pantry** prices everything else a dish uses: rice, pasta, bread and tortillas,
  vegetables and fruit, sauces, oils and spices. Cooked forms follow the dried or raw
  price (cooked lentils are the dried price times 0.4, cooked chicken the raw price
  times 1.33), so a price you set flows into them too.
- **Reading a line.** "1 cup (225 g) nonfat Greek yogurt" becomes 1, cup, 225g and the
  food. It reads fractions (1/2, 1 1/2, ½), ranges (2-3 eggs), words (a, two), sizes
  (small, large), cans by their weight, and every kitchen measure: cup, tbsp, tsp, oz,
  lb, g, ml, scoop, can, slice, handful, clove, stalk, link and piece.
- **Matching a food.** The longest name in the line wins, whole words only, so "peanut
  butter" beats "peanut", "soy milk" beats "milk", "egg whites" beats "eggs", "green
  beans" are a vegetable, and "rice" is never "ice".
- **A dish's price** is its cost shared over its protein, to the cent. One line it doesn't
  know adds 40 cents.
- **No number at all** when it would mislead:
  - under 10g of protein
  - fewer than 70% of the lines priced
  - the priced foods can't explain at least half the protein (the main protein is
    something it doesn't know)

### Tiers

| | Smart buy (gold, a spark) | Good value (lime) | The rest (a plain price) |
| --- | --- | --- | --- |
| A whole dish | $1.00 or less per 20g | up to $1.60 | over $1.60 |
| One food | $0.75 or less per 20g | up to $1.25 | over $1.25 |

A dish is judged more kindly than one food, because it carries its rice and vegetables.
All 30 built-in recipes get a price, from about $0.83 (a banana protein shake) to about
$3.76 (a smoked salmon bagel).

## The cheap protein shelf

Route `/protein-value`, opened from Meal ideas, Cart Run, the shopping list and Coach.

- **The hero** (gold to lime): "Protein per dollar", "Cheap protein shelf", and **your
  best buy** with a trophy: "Dried split peas, $0.24 per 20g protein".
  - "$5 buys 420g of protein" counts up as it opens.
  - "9x the protein per dollar of salmon fillet": the best buy against the priciest food
    on your shelf.
- **Filters**: All, Plants, Dairy and eggs, Meat, Seafood (only the ones your shelf has).
  A food keeps its place on the whole shelf when filtered.
- **The leaderboard**, cheapest protein first:
  - medals for the top three (gold, aqua, orange), a plain number after
  - the name and the pack: "$1.69 for a 1 lb bag", with a **Your price** tag once you
    set one
  - the price per 20g of protein, big, in its tier color
  - a bar for the protein a dollar buys, filling in one row after another
  - a tilted gold **Smart buy** stamp on smart buys, "64g protein per $1", and **On your
    list** when it is
- **Tap a food** for:
  - a tip ("Simmer 20 minutes, no soaking. A cup cooked has about 18g protein.")
  - what $5 of it buys
  - **What you pay for a 1 lb bag**: type your price and Save. It moves on the shelf,
    and every dish that uses it changes price. "Use the typical price" puts it back.
  - **Add to my list** (then "On your list")
- **The one amber button**: "Add the top 3 to my list". It adds the ones not already on
  the list, buzzes, chimes and throws confetti: "2 best buys on your list!". After that it
  turns into "Open my list".
- **It follows how you eat**: your diet, what you avoid, kosher, halal, keto, low carb,
  paleo and the meats you skip, and foods you told Coach to leave out. When nothing fits:
  "Nothing on the shelf fits how you eat right now. Make it yours sets that."
- **The note**: "Typical US store prices. Yours may differ, so tap a food to set what you
  pay."
- With Reduce Motion on, the bars are simply full and nothing counts up.

## Around the app

- **Meal ideas.** Each card has a price sticker on its picture: "$0.92/20g protein", gold
  with a spark for a smart buy. The best value of the deal (once two cards have a price)
  gets a tilted **Best value** ribbon with a trophy next to the meal tag. An idea it
  can't price has no sticker. The page before dealing has a way into the shelf.
- **Cook this** on Home shows the recipe's price per 20g protein next to its protein and
  minutes, with your prices.
- **Cart Run.**
  - The ready page says "2 smart buys on this run" in gold, and those items get a gold
    spark in the preview. It has a way into the shelf.
  - On the run, a protein food's card shows "$0.31 per 20g protein", and a smart buy gets
    the **Smart buy** stamp. Anything that isn't a protein food (spinach, rice) shows no
    price.
- **The shopping list** has a way into the shelf at the bottom.

## Ask Coach

- A question about cheap protein or food money ("cheapest protein?", "I'm broke", "best
  bang for my buck", "on a budget") is its own topic.
- **The built-in coach** answers with the top three for how you eat, with your prices:
  "Your best protein per dollar right now: dried split peas at $0.24 per 20g protein,
  then vital wheat gluten and dried lentils. Tap below for the whole shelf, or set what
  you pay." Buttons: **Cheap protein shelf** and Shopping list.
  - With numbers off, it names the foods without prices or grams.
  - When nothing fits, it says beans, lentils, eggs and big tubs of yogurt are some of
    the cheapest protein there is.
- **Claude** can send them to the shelf too: there's a new **value** button it may add
  when they ask about cheap protein or saving money on food. That part goes live with the
  next server deploy.

## Where it is kept

The pack prices you set stay on the phone for each account (`net-ai/prices/v1/<user>`),
cleaned on load (known foods only, over $0 and at most $99.99, to the cent). They are
never uploaded, and there is no event for any of it. Adding a food to the list is the
same list event as anywhere else (from "value"). Delete account, and signing out on a
shared phone, clear them. The privacy page's phone list says so.

## No database change

No new events, so no migration.

## Tests

- `tests/core/proteinValue.test.ts`:
  - reading lines (brackets, fractions, mixed numbers, ranges, words, sizes, cans, and
    never taking the start of a food for a unit)
  - the longest name winning, whole words only, and grams to dollars and protein
  - every built-in recipe priced sensibly, with most of its protein explained
  - a mix of smart buys and good value among the recipes
  - no number when it would mislead, the unknown-line extra, and the best value in a deal
  - the tiers
  - the shelf ranked, following diet, avoids, practices and foods left out, and what $5
    buys
  - prices you set flowing into the shelf and into dishes, and cleaning what was saved
  - the shelf food a list line names, and none for anything else
  - every food named, packed and tipped in the copy
  - Coach hearing a money question, and the value button
- `tests/ui/proteinValue.test.tsx`:
  - The shelf: the ranking, best buy, $5, the 9x line, medals, packs, stamps, one amber
    button, and nothing tracked.
  - Following how they eat, and the filters keeping each food's rank.
  - A food's tip and $5, setting your price (saved, tagged, re-ranked, kept on the
    phone), the typical price, a non-price, and adding to the list once.
  - The top three at once, the celebration, and opening the list.
  - Nothing fits, and prices kept per account until erased.
  - Meal ideas stickers, the best-value ribbon and an idea with no price.
  - Cook this with your prices.
  - Cart Run smart buys, prices on protein cards only, and the stamp.
  - The shopping list's way in.
- `tests/ui/coach.test.tsx`: the money answer for any diet, vegan without gluten, with
  your prices, with numbers off and when nothing fits; the built-in answer's shelf
  button; Claude's value button; and the money question in the banned-words sweep.
