# Net AI: Stage 21, the app learns from you

Every earlier rule still applies (SPEC.md through STAGE20.md).

## What it learns (`core/taste.ts`)

From the last five weeks of meals and workouts and the cookbook, worked out on the
phone whenever it's needed (nothing new is stored on the server):

- **Your go-to proteins** (up to 3 of 14: chicken, Greek yogurt, salmon, tofu...) and
  **your kind of food** (up to 2 styles: Mexican, Asian, bowls, salads...), from the
  words in meal names. Something counts once it shows up at least 3 times and in at
  least 15% of meals.
- **Your favorites**: meals logged 3 or more times (top 3).
- **Your rhythm**: when your first and last meals of the day usually are.
- **Where your protein comes from**: morning, midday or evening, with a tip when it all
  lands in the evening.
- **How you move**: the activity done most (2 or more times) and its usual minutes.
- **Your signature dish**: the dish cooked most in Chef mode (2 or more cooks).
- Food insights wait for 5 meals. **How well I know you** fills to 100% at 60 meals.

## Where you see it

- **What I've learned** (`/learned`, from the You tab and Home's card): the meter, a
  card for each insight, "New" on ones not seen before, and the **Use what I learn**
  switch.
- **Home**: "I noticed something" when there's a new insight (until it's seen).

## Where it's used (unless the switch is off)

- **Meal ideas**, **What fits next** and **Workout ideas** send the learned keys with
  the request: proteins and styles, and the usual activity and minutes. Only fixed keys
  ever leave the phone (never meal names or typed words), and the Edge Functions keep
  only keys they know (`cleanTasteHints`) before adding a line to the prompt.
- **Cook this** puts recipes with a loved protein first (within the eating style and
  focus) and says "Picked because you love chicken".
- **Workout ideas** starts on your usual length, place and focus.
- **Photo scans** come up the way you fixed them last time (SCAN.md). Nothing about that leaves the phone.

Kept on the phone per user: the switch and which insights were seen (cleared on sign
out from memory, and from the phone when the account is deleted).
Deployed: `meal-ideas`, `what-fits`, `workout-ideas`.
Tests: `tests/core/taste.test.ts`, `tests/ui/learned.test.tsx`, and the learned cases
in `tests/edge/mealIdeas.test.ts`, `whatFits.test.ts` and `workoutIdeas.test.ts`.
