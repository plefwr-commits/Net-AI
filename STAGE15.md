# Net AI: Stage 15, Chef mode everywhere

Every earlier rule still applies (SPEC.md through STAGE14.md): one amber button per
view, Reduce Motion respected, nothing rewards eating less, progress never shows
calories.

Every place the app suggests food now shows how to make it, and cooking it is a game.

How Chef mode looks and moves has since changed (DESIGN.md, "The everyday moments"):
the bowl, the moving pictures, timers that keep going, the lid. The rest still holds.

## 1. Chef mode

One full-screen cook-along (`/cook`, `screens/cook/ChefScreen.tsx`) that every recipe
opens, the same way:

- **Gather.** A hero card (the dish, its emoji when it has one, protein, time, calories,
  number of steps, and your chef rank), then the ingredients to tick as you grab them.
  Each tick pops with a haptic; a bar fills ("3 of 6 ready") and all of them light
  "Everything's here. Let's cook!" **Start cooking** is the amber button.
- **Cook.** One big step at a time on a card that slides in, a segmented bar of steps,
  and a cheer after each ("Nice work, chef!", "Halfway there!", "Almost there!"). Any step
  that names a time gets a **built-in timer** (`core/chef.ts`): "Bake 8 to 10 minutes" is
  an 8:00 timer (a range starts at its low end), "Microwave 60 to 75 seconds" is 1:00,
  "Freeze 2 hours" is 2:00:00. A ring empties as it runs; pause, resume, +1 min, reset.
  It runs by the clock, so it stays right after the phone sleeps, and it buzzes with a
  sound when time's up ("Time's up! Check it."). **Done! Next step**, then **Plate it up!**
- **Plated.** Confetti, "Chef mode: complete!", the dish number ("Dish number 7 cooked")
  and the **chef rank** it grows: Rookie (0), Home cook (3), Line cook (10), Sous chef
  (25), Head chef (50), with a bar and "2 more dishes to Home cook"; a new rank gets
  "New rank: Home cook!" and the badge sound. "Log it for +33g protein today", then one
  tap logs it the way the screen that opened Chef mode does.
- Dishes cooked are kept on this phone, per user (`cook/chefStore.ts`), counted when a
  cook-along reaches Plated, logged or not.

## 2. Wherever there's food to make

- **Cook this** (Home): "Let's cook" opens Chef mode (it replaces the old recipe sheet);
  "I made it! Log it" logs one serving.
- **Meal ideas**: every card has **Cook it step by step**, on the front and next to the
  recipe on the back. Cooking it through logs the idea and goes Home for the reaction.
- **Craving Flip**: a flip's recipe reads at a glance (ingredients, numbered steps) with
  **Cook it step by step**. Chef mode's last button is **Flip it!**: it logs the flip, so
  the flip still counts, collects, and plays "Craving flipped!".
- **What fits next**: the AI now returns a short recipe with its suggestion (ingredients
  for that one portion and 1 to 5 steps); **How to make it** opens Chef mode, and an
  answer without a recipe (an older server) simply shows no button. The `what-fits`
  function is deployed live.
