# Net AI: Stage 18, the shopping list

Every earlier rule still applies (SPEC.md through STAGE17.md).

Recipes tell you how to cook; the shopping list gets the food in the house first.

## Where

- **Chef mode**, on "Gather your ingredients": tick what you already have, then
  "Add the 2 you don't have to my list" (or "Add them all to my shopping list" before
  ticking anything). It answers "Added 2 to your list" with "Open list". Hidden once
  everything is gathered.
- **Your cookbook**: "Add ingredients to my list" on every dish, and a "Shopping list"
  row at the top with how many things there are to get.
- **You** tab: a "Shopping list" row under Your cookbook ("5 to get").

## The list (`/shopping`)

- Everything to get, **aisle by aisle** in the order you'd walk a store: Fruit and veg;
  Meat, fish and tofu; Dairy and eggs; Bread and grains; Frozen; Pantry; Everything else.
  Each item shows the dish it's for ("For Chicken pesto flatbread").
- **Tap to drop it in the cart**: the circle pops and ticks, the item moves to "In the
  cart", and the bar fills ("3 to get, 5 in the cart"). The last one is **"All shopped!
  Time to cook."** with confetti, a sound and a buzz (no confetti with Reduce Motion).
- **Add your own** at the top (coffee, paper towels); it's sorted into its aisle too.
- **Clear the cart** (the one amber button once anything is ticked) takes away what's
  checked off; otherwise the button is "Add from your cookbook". The x on a row removes it.
- **Share the list** as text (to a partner or a notes app): aisle by aisle, only what's
  still to get. On the web it shows only where the browser can share.

## How

- **Aisles** (`core/shopping.ts`, `aisleOf`): reads the ingredient before any comma and
  without brackets, and the last aisle word wins, since that's usually the thing itself
  ("chicken broth" is pantry, "Greek yogurt" is dairy); a longer phrase beats a shorter
  one ending on the same word ("peanut butter" is pantry, "green beans" are fruit and
  veg); anything frozen is frozen. Plurals are read as singular ("berries", "tomatoes").
- The same ingredient for the same dish isn't added twice while it's still to get. Up to
  200 items.
- **Kept on the phone**, per user (`cook/shoppingList.ts`, AsyncStorage
  `net-ai/shopping/v1/<user>`): a list is for the shop you're about to do, on the phone
  in your hand. Signing out keeps it for next time; deleting the account erases it.
- Two new events, `shopping_added` (from chef, cookbook or typed, with a count) and
  `shopping_done`. Migration `20261214000100_stage18_shopping_events.sql` (applied live)
  only adds them to the allowed event names; nothing new is stored on the server.
- Tests: `tests/core/shopping.test.ts`, `tests/ui/shopping.test.tsx`, and the shopping
  cases in `tests/ui/chef.test.tsx` and `tests/ui/cookbook.test.tsx`.
