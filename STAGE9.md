# Net AI: Stage 9, fix anything, type anything, reach any day

Every earlier rule still applies (SPEC.md through STAGE8.md). Nothing rewards eating
less; no new AI calls; no new request per screen.

## 1. Fix a meal on any day

- In a day sheet (Today or an earlier day), every meal is a button: tap it to change
  its portion (the same Portion sheet as Today's list) or delete it.
- Delete asks for a second tap ("Tap again to delete it"), so a slip can't lose a
  meal. Today's list keeps its swipe actions, and its Portion sheet now has Delete too.
- Changes are optimistic through the outbox like every edit: the day's orb, the
  streak, XP and the week's challenge follow at once. Editing never celebrates.

## 2. Type it in

- Log food has a fourth way in, Type: "What was it? (optional)", Calories and
  Protein. For a restaurant menu or a label without a barcode. The + menu has a
  "Type it in" tile too.
- The numbers are the user's own, so it's not an estimate. Protein alone is fine
  (calories can stay empty); neither isn't a meal yet, so Next stays off. A meal with
  no name is "Quick add".
- The same limits as every meal (up to 5,000 cal and 500g protein in one entry,
  with a kind "Split it into two?"). Protein that more than fills the calories gets a
  gentle "Worth a second look" (labels round, so 10% slack), and is still allowed.
- Next goes to the same confirm step (servings, then the one amber Log it). Back keeps
  what was typed. It works on an earlier day too (Stage 8).
- Saved with source `manual`: migration `20261207000100_stage9_manual_source.sql`
  adds it to the meals CHECK (applied to the live project). Logged again from Your
  usuals it's `recent`, like any usual.

## 3. Any day from the 4-week grid

Written when this part starts.
