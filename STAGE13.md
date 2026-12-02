# Net AI: Stage 13, collect your flips, beat your own

Every earlier rule still applies (SPEC.md through STAGE12.md): nothing rewards eating
less, never "left/remaining/budget/goal", one amber button per view, Reduce Motion
respected, burn is never worked out by AI. Progress never shows calories.

Nobody asked for this stage by name. It builds on Stage 12, so the two features just
made fun keep paying off over time and stay personal.

## 1. The flip collection

- Every built-in craving on Craving Flip has a **dot for each flip that suits the
  user's eating style**, lit once that flip has been made (logged). With all of them
  made the tile turns **gold with a star: mastered**.
- A chip at the top counts the whole collection: "5 of 42 flips collected" (the total
  follows the eating style, so a vegetarian's 42 is smaller).
- On a built-in craving's cards, each flip says **Made** (already collected) or **New**
  (not yet). AI flips have neither.
- "Craving flipped!" adds where the flip leaves its craving: "New flip collected! 2 of 3
  burger flips", or "Made again. 1 of 3 burger flips collected". The last one is
  **"Pizza mastered!"**: a gold card, a second burst of confetti, the badge sound, and
  it stays a little longer before heading home.
- Counted from logs, so it's honest: deleting a flip's meal takes it out again.
- Data: a built-in flip's row keeps its craving (`swaps.library_key`), and Home's
  one request returns the flips made (`flips_collected`: craving and option). Flips
  logged on the phone count at once, before the server has them. Migration
  `20261211000100_stage13_collect_bests.sql` (applied live; it also holds part 2's
  workout distance).

## 2. Power Up: pace and distance bests

Written when this part starts.
