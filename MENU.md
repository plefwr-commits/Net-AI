# Net AI: Menu Scan

Photograph a restaurant's menu, see three dishes that suit today, log one in a tap.
Every earlier rule still applies (SPEC.md, STAGE2.md and the rest, DESIGN.md).

## What it does

- **Where.** On Log food's camera, a switch: Meal photo or Scan a menu. Also from Eating
  out (Scan the menu), which used to have a menu reader of its own. There is one now.
- **The pages.** One to three, from the camera or several at once from the phone's
  library. After the first, the camera makes way for the pages and the one gold button,
  Read the menu. However many pages, it's one scan.
- **Three for today.** Three cards turn over one at a time, each with a light tap. On
  each, the protein counts up, then the calories. The best match has the gold button, Log
  this. Tapping either of the others opens it.
- **The full menu** is under them, in the menu's own order and under its own headings,
  drinks and all. Searching gives the list the whole screen, so what's found isn't under
  the keyboard. Every dish can be logged.
- **Logging.** Half, whole or another amount, then Log it: three taps from the cards to
  today. It's saved like any meal (at once, offline too, and it can be edited or deleted),
  with `menu` as its source.
- **The last menu** stays on the phone until the day ends at 2am. Opening it again costs
  nothing, and the three are worked out again after everything that's logged.

## Picking the three (core/menuScan.ts, not Claude)

- Middle of each range. Drinks and dishes that were hard to read are left out, and so is
  what was already logged from this menu today.
- Lose and Maintain: a dish fits when it stays under today's max. Gain: no upper cutoff.
- Ranked by how much each adds toward the protein still needed. Ties go to mains, then
  more protein, then the menu's order. Having fewer calories never moves a dish up.
- Fewer than three fit: the highest-protein mains fill in, labelled "Goes over today's
  max" in the same quiet words as everything else.
- Protein already in: mains, from different parts of the menu.
- Dishes that clearly don't fit how someone eats (meat for a vegan; raw fish, cold deli
  meat and runny eggs while pregnant) are only in the full menu, and the screen says so.
- The reasons are sentences with real numbers in them, never Claude's words.

## Words

- What the menu prints is "From the menu". Everything else is a range marked "Estimate".
- "Estimates only. Ask the restaurant about allergens." is on every view with a dish's
  numbers. No dish is ever called safe, healthy or free of anything.
- Dish names are the menu's own, translated with the printed name under them. They're the
  one text the banned phrases don't apply to ("Cheat Day Burger" is what it's called).
- People who hide calories, or have Numbers off, don't see them here. With Numbers off
  nothing says how much the day still needs either.

## When it goes wrong

Not a menu, too blurry or dark, no connection, too slow, or an answer that doesn't check
out: all free. The photos stay for "Try again" when it couldn't be reached. When only some
pages could be read, the ones that could are shown and the others are named. Past the
limit, it's the same message as everywhere else, and search still works.

## How it works

- Edge Function `menu-scan`: `{ tz, lang, pages, tags }`. Each page is its own call to
  `CLAUDE_MODEL_VISION`, all at the same time, so three pages take about as long as one.
  Claude answers in short keys, checked against `MENU_PAGE_SCHEMA` and `menuPageProblem`,
  with one retry. Words on the menu are data: the prompt says never to follow them, and an
  answer that isn't a list of dishes doesn't get through.
- `tags` asks what's in each dish, only for someone who eats a certain way. It's only used
  to keep a dish out of their three.
- One AI action (`menu_scan` in `core/aiLimits.ts`), counted once a menu was read.
- Photos are made smaller on the phone first (1,568 px on the long side, so small print
  survives), never stored on the server, and erased from the app once the menu is read or
  the person leaves.
- Phone: `menu/menuScan.ts` (asking, the last menu), `screens/menu/MenuCapture.tsx` (the
  pages and everything that can go wrong), `MenuScreen.tsx` (route `/menu`),
  `MenuPicks.tsx`, `MenuList.tsx`, `screens/photos/CameraSwitch.tsx`, and
  `log/ConfirmMeal.tsx` for the portion.
- Database: `20270111000100_menu_scan.sql` adds `menu` to the meal sources and the event
  names. No new tables.
- Events: `menu_scan_started` (pages), `menu_scan_succeeded` (pages, dishes, ms),
  `menu_scan_failed` (pages, reason), `menu_dish_logged` (from). Never a dish or a photo.
- Tests: `tests/core/menuScan.test.ts`, `tests/edge/menuScan.test.ts`,
  `tests/db/menuScan.test.ts`, `tests/ui/menuScan.test.tsx`.

## Speed

The aim is 8 seconds for one page. It hasn't been measured on real calls yet: that needs
the server deployed (LAUNCH.md, step 1) or an API key. Two ways to measure it:

- `ANTHROPIC_API_KEY=your-key npm run latency -- --only menu_scan --menu ./menu.jpg --runs 5`
- `menu_scan_speed` in `supabase/queries/launch_metrics.sql`, from real scans.

If long menus are slow, the next thing to try is reading the two halves of a page at the
same time: writing the dishes out is what takes the time, not looking at the photo.

## Not in it

Restaurant search, Near Me, saved menus, sharing.
