# Net AI: Stage 29, Protein first

Every earlier rule still applies (SPEC.md through STAGE28.md). Ideas #4 and #10: lead with
protein, and make calories quieter.

**Home leads with** (Settings, Your look; saved with the profile as `calorie_view`):

| Choice | The middle of Home | Calories on Home |
| --- | --- | --- |
| **Protein** (`protein_first`, the default for everyone) | today's protein grams, big, in protein colors, "of 112g protein"; a gold trophy and "Protein hit!" once the target is hit | small print in the legend ("Energy: 1,240 under your max"), meal rows, Cook this, What fits next |
| **Energy** (`classic`) | the calorie number, as before Stage 29 | as before |
| **Protein only** (`protein_only`) | the protein grams, as in Protein | none: no calorie number in the middle, the legend, meal or Power Up rows, Cook this, What fits next, the day sheet or the floating "+cal" chip |

- With protein leading, the **protein ring moves outside** (the big ring) and energy goes
  inside (`EnergyRings` `lead` prop). The rings still fill in every choice.
- The settings preview shows the rings in the chosen order, with a one-line hint for each
  choice.
- Everything that already left calories out (Progress, Week Wrapped, Seasons, share cards)
  still does. The Log screen still shows calories, since you need them to check a portion.
- Event `calorie_view_set` {view}. Migration `20261222000100_stage29_protein_first.sql`
  adds the column (default `protein_first`, checked to the three choices) and the event.

Tests: Home (protein first, the protein hit, protein only), Settings (the picker), and
the database (the default and the check).
