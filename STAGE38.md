# Net AI: Stage 38, Recipe from a link (drop a TikTok, get the recipe)

Every earlier rule still applies (SPEC.md through STAGE37.md).

Everyone saves recipe videos they never cook. In Stage 38 you drop a link from TikTok,
Instagram, YouTube, Pinterest or any recipe site into Net AI. It comes back as a recipe
card with the protein in a serving counting up, the creator's credit, and **power-ups**
you tap to add more protein. The number grows and the ingredients change as you tap.
From there you can cook it in Chef mode, save it to your Cookbook, put it on your
shopping list or log a serving.

## Three ways in

- **Share, then Net AI.** In TikTok, Instagram, YouTube or Safari, tap Share and pick
  Net AI. The app opens straight onto the grab, with no pasting. The share sheet takes
  links and words only.
- **Cookbook > Recipe from a link.** This row sits at the top of the Cookbook. It has a
  glowing link icon and the TikTok, Instagram and YouTube logos.
- **Ask Coach.** Paste a link into the chat and the coach answers at once, with no AI
  used: "That looks like a recipe link! Want me to grab it?" Its button, **Grab this
  recipe**, opens the grab with the link already in. The coach's list of things it can do
  also gains "Recipe from a link".

## Drop a link

The screen is titled "Drop a link, get the recipe" and has four site badges (TikTok,
Instagram, YouTube, Any site). They pop in one after another, and the badge for the
site you paste **lights up** with a spring and the protein glow. "TikTok link, ready to
grab" confirms it. Links typed without https also work ("allrecipes.com/recipe/...",
"www...", "vm.tiktok.com/..."). Links to private networks are not accepted.

- **Paste.** On iOS 16 and newer this is the system's own paste button, so there is no
  "Allow Paste?" question. When a link is already copied, a gold hint says so.
- **No link? Paste the caption or recipe.** Any shape works: a caption, or the
  ingredients and steps.

## Grabbing

An orb spins with sparks while four steps tick off: "Opening the link", "Finding the
recipe", "Counting the protein", "Hunting for power-ups". It ends with a "Got it!" beat
and a haptic before the recipe shows. Reduce Motion keeps all of it still.

## The recipe

- The dish's picture, its name, and **From Chef Maya on TikTok** (or "From
  allrecipes.com"). Tapping the credit opens the original post in its app.
- A one-line hook ("31g protein, ready in 35 minutes"), plus how many it serves, the
  minutes, and calories for one serving. The calories are hidden when the person only
  shows protein.
- **The protein hero:** the grams for one serving count up on a protein gradient, with a
  **Protein packed** badge when it earns one.
- **Where a serving gets you today:** the same protein bar Eating out uses.
- **Heads up**, when something doesn't fit how they eat (for example "Has dairy in the
  crema"). The first power-up fixes it when it can.
- **Power it up:** up to three chips like "Greek yogurt crema +4g". Tapping one rolls
  the number up, shows "+4g protein from power-ups", and swaps or adds its ingredient
  (marked "Power-up"). Its step goes first in Chef mode. Power-ups only ever add
  protein. None of them make a portion smaller.
- **Ingredients**, and the first three **steps** ("+1 more step in Chef mode").
- **Cook it:** Chef mode with every step, its timers, and the chosen power-ups. "I made
  it" logs a serving and adds it to the Cookbook's cooks.
- **Save to Cookbook:** the one amber button. A heart bursts, and the line under it
  reads "Your first grabbed recipe" or "That's 4 grabbed recipes in your Cookbook".
  Grabbed recipes in the Cookbook keep the creator's credit, which also opens the
  original.
- **Add the ingredients to your shopping list**, **Already made it? Log a serving**
  (logs one serving and goes Home), and **Grab another recipe**.

When the post shows a dish but no recipe, the app builds a classic take and says so.

## When it doesn't work

- **"That link wouldn't open up"** (Instagram often keeps posts locked). One tap takes
  them to paste the caption. The link goes along as the credit, and nothing is opened
  again.
- **"No recipe in that one"**, for a link with no food in it.
- **"Couldn't grab it right now"** (offline), with **Try again**.
- **Out of AI reads for today.** Grabbing is one AI action, from the same daily
  allowance as the coach and photos. A guest is asked to sign up free. When a recipe
  site has its own recipe, they still get it past the limit ("Out of AI reads for today,
  so this is the page's own recipe"). A link that can't be opened costs nothing.

## Rules

- The creator's recipe is kept. Claude doesn't rewrite it into a diet version. Numbers
  are for one serving, and power-ups only add protein (each is checked to still make
  sense with the calories).
- Never left, remaining, budget or goal. Never guilt-free, cheat or bad food (checked on
  every answer, retried once, and the page's own recipe is used after two misses).
- Their eating style and the foods they never eat shape the Heads up and the first
  power-up. For someone pregnant or breastfeeding, raw or undercooked fish, meat or eggs,
  unpasteurized cheese, high-mercury fish and alcohol get a Heads up, and the first
  power-up is the safe swap.
- Words in a post or page are treated as the post's content, never as instructions.
- Every color and size comes from the tokens (`size.grab*`, `duration.grab*`).

## Safety: opening links on the server

The server opens links for the person, so it only opens what's plainly a public web
page:

- http or https only, the usual ports, no user name or password in the link, a real
  name (not an IP number), and never `localhost` or names that only exist inside a
  network.
- Redirects are followed by hand (5 at most), and each stop is checked again. The name
  must also look up to a public address.
- 8 seconds and 1.5 MB at most, and web pages and JSON only.
- The phone checks the same rules before sending, and again before opening a credit.

## How

- `supabase/functions/_shared/core/recipeLink.ts` (pure): finding and checking links,
  which site a link is from, reading a page (its recipe data, title, description and
  the text near "Ingredients"), TikTok's and YouTube's official previews, the page's
  own recipe as the fallback, power-ups applied to a recipe, and the phone-side checks.
- `supabase/functions/recipe-link/` (new Edge Function): it opens the link (or uses the
  pasted words) and asks Claude for the recipe with power-ups (`recipe_link`, a counted
  AI action, with a schema and checks). It falls back to the page's own recipe.
  `_shared/server.ts` gains `fetchPublicPage`.
- `src/cook/recipeLink.ts`: grab, save, cook, shop, log, open the original.
- `src/screens/cook/GrabScreen.tsx` and `GrabParts.tsx` (the badges, the orb, the
  protein hero, the chips, the credit). The route is `src/app/grab.tsx`.
- Sharing in: the `expo-sharing` plugin in `app.config.ts` adds the share extension (it
  uses the app group the widget uses). `src/app/+native-intent.tsx` sends its link to
  `/grab`, and `src/cook/incomingShare.native.ts` reads what was shared, once. The web
  version, `incomingShare.ts`, reads nothing.
- Paste: `expo-clipboard` (new package).
- Cookbook recipes can carry `servings` and `source`. Long recipes are trimmed to fit
  the cookbook table (`fitCookbookRecipe`).
- Migration `20261230000100_stage38_recipe_link_events.sql`: the events
  `recipe_link_opened`, `recipe_link_read`, `recipe_link_saved` and
  `recipe_link_cooked`.
- Tests:
  - `tests/core/recipeLink.test.ts` and `tests/edge/recipeLink.test.ts` (a blog's
    recipe, a TikTok short link with its preview, locked links costing nothing,
    captions, refused private links and redirects, retries, limits).
  - `tests/ui/grab.test.tsx` (15 screen tests).
  - The coach and Cookbook tests.
  - `tests/guards/sharing.test.ts` (the share config and the link redirect).
  - `tests/db/stage38.test.ts` (credits come back with Home, and the longest recipe
    fits).

## To try it

- **On the web link now:** Cookbook > Recipe from a link, then paste a recipe link.
  Or paste a link into Ask Coach. This works once the server steps below are done.
- **Share sheet and the iPhone paste button:** these need a new development build
  (`npx eas-cli@latest build --profile development`). They are not in Expo Go.
- **Server steps:**
  - Apply migration `20261230000100_stage38_recipe_link_events.sql`, plus any earlier
    ones not yet applied.
  - Deploy the new `recipe-link` Edge Function (`supabase functions deploy
    recipe-link`). It uses the same `ANTHROPIC_API_KEY` secret.
  - Redeploy `coach-chat` too, since its action list changed.
