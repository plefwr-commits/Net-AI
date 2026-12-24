# Net AI: a photo scan that gets it right the second time

A scan is an estimate. It can't see the olive oil, it can't tell a big bowl from a small one, and now and then
it calls dal a curry. Before this, someone who corrected a meal on Monday had to correct the same meal on
Tuesday. Now one fix is enough.

## On the confirm step

- **Is the size right?** Smaller and Bigger, one tap each, from half the size to twice. The plate between them
  grows and shrinks (its area follows the size), and the portion, protein, calories and fiber move together. A
  portion with a weight gets a new weight ("1 bowl, about 500 g"); one without says how it compares ("1 bowl, a
  bit bigger").
- **How much did you have?** is its own question: 1/4, 1/2, 3/4, All, Twice. Half a bowl today says nothing about
  how big the bowl is, so this is never remembered.
- **Edit** opens the name and the numbers to type over. Typed numbers are theirs, so they aren't called an
  estimate any more. Changing only the name keeps the estimate, and another dish finds its own plants.
- **Not right? Search instead** still searches the food list, with the photo held on to.
- **"I'll remember this for next time."** shows as soon as something is different from what the scan said.

## The next photo of the same meal

- **It was something else, or the numbers were theirs:** it opens as what they logged, says `Last time, you
  changed "Chicken curry" to this.` and offers "Use today's scan instead".
- **The size was off:** today's reading opens at the size they picked last time.
- **The scan isn't sure:** what they picked last time is first in the list, marked "From last time".
- **The last answer wins.** Logging the scan's own reading as it is forgets the fix.

## When two scans are the same meal (`core/scanFixes.ts`)

- The same words, whatever the case, accents, plurals, order or filler ("Rice and beans", "Beans with rice").
- Or, for names of three words or more, one harmless word extra and about the same calories. A word that tells
  (fried, vegan, chicken, sin...) always means another dish.
- Their own numbers for the same dish are used only when the scan reads about the same calories as last time
  (within 35%), so a double portion isn't shown as a single one.
- When in doubt it does nothing, and the scan's own answer shows as always.

## Where it's kept

Only on the phone (`src/log/scanFixes.ts`), up to 60 dishes. Never sent, not to the AI and not as a usage event,
erased with the account, and a guest's fixes come along when they join one. **What I've learned** lists them
under "Your photo fixes", each with a way to forget it, and "Use what I learn" turns the whole thing off.

It works on the phone alone: the scan's request, its prompt and its answer are the same as before.

A usual tapped while holding a photo now takes the photo along, like anything else picked for it.
