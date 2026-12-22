# Net AI: Stage 16, pictures of the food

> **Retired in Premium Part 3 (December 22, 2026).** Dishes show the person's own
> photos now, never a generated picture. See PREMIUM3.md. What follows is how it
> used to work.

Every earlier rule still applies (SPEC.md through STAGE15.md).

Every dish the app suggests now shows a medium-size AI picture of the food.

## Where

- **Chef mode**: across the top of the hero (with the chef rank pill over it), and
  again on "Chef mode: complete!".
- **Craving Flip**: on each flip card and across the top of a flip's recipe.
- **Meal ideas**: on the front of each card.
- **Cook this** (Home): across the top of the recipe card.
- **What fits next**: above the suggestion.

## How

- **One picture per dish, shared.** A picture is named after the dish
  ("chicken-pesto-flatbread-pizza") and kept in the public `food-images` bucket, so each
  dish is drawn once, ever, and loads instantly for everyone after that
  (`core/foodImage.ts`). Only the dish's name goes to the image model: never anything
  about the person.
- **The phone** (`components/FoodImage.tsx`) loads the picture straight from its public
  address. While it loads, and whenever there's none, it shows the dish's own art: a warm
  gradient (aqua for flips) with the craving's emoji or a plate, with a soft shimmer.
  When a dish has no picture yet it asks the `food-image` Edge Function to draw it once
  ("Drawing your dish"), then fades the picture in. Real pictures carry a small
  "AI picture" tag. Reduce Motion: no shimmer, no fade.
- **The Edge Function** (`food-image`, deployed): answers with the picture if it exists;
  otherwise draws it with OpenAI's Images API (`gpt-image-1`, low quality, 1536 x 1024,
  WebP), stores it and answers with its address. The prompt asks for an appetizing,
  plated food photograph with no text, people or hands.
- **Limits**, so a bill can't run away: 30 new pictures per user per day and 400 for
  everyone together (`claim_food_image`, service role only), counted only when a new
  picture is drawn, never against AI actions.
- **Needs `OPENAI_API_KEY`** in Supabase (Edge Functions, Secrets). Without it the
  function answers "unavailable" and every dish keeps its drawn art.
  `FOOD_IMAGE_MODEL` and `FOOD_IMAGE_QUALITY` change the model and quality.
- Migration `20261212000100_stage16_food_images.sql` (applied live) adds the bucket, the
  daily counts and the claim function. Deleting an account removes its counts; pictures
  belong to no one, so they stay.
