# Net AI: Stage 31, Cart Run (get it delivered)

Every earlier rule still applies (SPEC.md through STAGE30.md).

The shopping list gets the food into the house. Cart Run gets it there without
leaving the couch: pick a delivery store once, then race through the list one
card at a time, adding each thing to your cart in the store itself.

## Where

- **Shopping list**: a "Get it delivered" card under the title whenever there's
  something to get ("Race through 11 things on Walmart", and your best pace once you
  have one). It opens `/cart-run`.

## Cart Run (`/cart-run`)

- **Where do you shop?** Instacart, Walmart, Amazon Fresh, Target or Kroger. Picked once,
  remembered; "Change store" on the next screen. Small print: prices, delivery and
  checkout are all on the store, and Net AI never sees your cart.
- **Ready**: "10 things to get" on the store's colors, every card as a chip, and the pace
  to beat ("Your best: 12s an item. Beat it!", or "Your first cart run. Set the pace!").
  The amber button is **Start the cart run**.
- **The run**: one card at a time, aisle by aisle (fruit and veg first), each with its
  aisle, "4 of 10", the thing in big type, how the recipe wrote it, and the dish it's
  for ("For 2 dishes" when the same thing is on the list twice: two egg lines are one
  card). A clock runs at the top and the bar fills.
  - **Find it on Walmart** (the amber button) opens the store's own search for that
    item ("150 g chicken breast, sliced" searches "chicken breast").
  - **In my cart** ticks every list line for that card, plays a ding and flies the card
    into the cart. Two or more in a row is a combo ("3 in a row!") that pops.
  - **Skip it** flies the card off and leaves it on the list.
- **Done**: "Cart full!" (or "9 in the cart!") with confetti, the trophy, the time, seconds
  an item and **New best!** when you beat your pace, then **Check out on Walmart** (the
  store's cart). Anything skipped "is still on your list for next time". Skipping
  everything is "Nothing added this time", with no confetti and no checkout.
- A pace counts toward your best from 3 in the cart (the first counted run sets it).
  Reduce Motion: cards change without flying and the combo doesn't pop.

## How

- `core/grocery.ts`: `groceryQuery` (amounts and units only at the start, how it's cut
  anywhere, anything after a comma or in brackets, so "1 (15 oz) can black beans,
  drained and rinsed" searches "black beans"; "2% milk" and "crushed tomatoes" stay as
  they are), `cartRunItems` (one card per search, aisle order), the stores' search and
  cart links, and pace and best.
- The store, the best pace and the number of runs stay on the phone, per user
  (`grocery/grocery.ts`, AsyncStorage `net-ai/grocery/v1/<user>`); deleting the account
  erases them. Nothing about the list goes to the server; a store sees only the search
  you open.
- Why links and not a partner cart API: those need a business partner key from each store
  (Instacart's developer platform, for one) and send the whole list to them. Links work
  today for everyone, with no key, and the store links all live in one table.
- Events: `grocery_store_set` (store), `cart_run_started` (store, items), `cart_run_done`
  (store, got, skipped, seconds, new_best). Migration
  `20261224000100_stage31_cart_run_events.sql` only adds them to the allowed names.
- Tests: `tests/core/grocery.test.ts`, `tests/ui/cartRun.test.tsx`.
