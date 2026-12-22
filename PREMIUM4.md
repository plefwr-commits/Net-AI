# Premium Part 4: every screen

December 22, 2026. A pass over every screen, so they read as one app made by one
team. The rules it follows are in [DESIGN.md](DESIGN.md).

## New shared pieces

- **Food drawings** (`src/art/foodArt.ts`, `components/FoodArt.tsx`): 44 small gold-leaf
  drawings on one 48-point grid. They replace every emoji and stock icon for food:
  Craving Flip, Eating out, meals and dishes with no photo. `foodArtFor(name)` picks one
  from a food's name in English or Spanish, and a plate when it can't tell.
- **Workout figures** (`src/workouts/activityShapes.ts`): running, swimming, yoga and
  hiking, from Material Design Icons by Pictogrammers (Apache 2.0).
- **One header, one text field, one section, one dish row, one medal.** See the table in
  DESIGN.md.
- **Any screen can be opened first.** A link or a refresh used to show zeros until Home
  had loaded. Now `useHomeData()` makes the same one request itself, and the screen holds
  its shape (`HoldingScreen`) until the numbers are there.
- **A page for links that go nowhere** (`src/app/+not-found.tsx`).

## Screen by screen

- **Setup:** one progress bar in place of dots, a bar and a big circle; each question
  starts at the top; the terms line is always in view next to the last button.
- **Progress, Health, day recap, garden, lab, season:** one stats card, plain section
  names, "how it works" behind a tap.
- **Settings, Make it yours, cookbook, shopping list:** every way in is the same row.
- **Coach:** white moves with gold icons, your messages in champagne, notes and memory in
  the same cards as everywhere else.
- **Log food, Just say it, Eating out, Craving Flip:** drawings, matching rows, shorter
  hints that fit.
- **Meal ideas, next stop:** the dish's drawing where its photo would be; on a short phone
  it moves beside the name so nothing is squeezed.
- **Workouts:** real figures, one style for chosen.
- **Small phones and Spanish:** checked at 360 points wide and 640 tall in both languages.
  Long words shrink to fit their tile instead of breaking or being cut off.

Also fixed: an error on cooking and workout screens when a browser won't keep the screen on.
