# Net AI: Stage 4, polish and speed

Every earlier rule still applies (SPEC.md, STAGE2.md, STAGE3.md). No new AI calls and
no new server requests per screen.

## 1. App icon and splash

The Expo template icon is replaced by the app's own: Home's energy ring (lime to mint)
around the protein ring (orange to gold), glowing on the app's dark green. Android gets
an adaptive icon (foreground inside the safe zone, a monochrome layer, the dark green
background). The splash screen shows the rings on the same green (expo-splash-screen).

## 2. Your usuals

- Log food opens with "Your usuals": the meals logged most in the last 35 days, from
  the data Home already has. Up to 8, scrolling sideways; hidden until there is one.
- Grouped by name and portion, ignoring case and spacing. Each log scores 1, plus 1
  more if it was within 2 hours of the time of day now, so breakfast leads in the
  morning. Ties go to the most recent. The newest log gives the numbers and servings.
- One tap logs it again exactly as last time (source 'recent') and goes back to Home
  for the log reaction. Edit the portion from Home if it was different.
- A usual that started as a swap is logged as a plain meal: it is not a new swap.

Done when: the same meal typed differently counts once; the ranking follows the rules;
one tap logs the right numbers.

## 3. Your progress

- Tapping the streak or swaps tile on Home opens "Your progress", built from the days
  Home already has (no request).
- Four stats for the last 7 app days: days logged (of 7), protein days (the weekly
  recap's rule: protein reached the target), swaps made, and the streak with the best.
- "Protein each day": seven bars against a dashed target line. Days that reach the
  target are full orange-to-gold with a glow and a star; the rest are soft orange.
  Bars grow in one after another; with Reduce Motion they are simply there. Under it:
  "Best protein day: Monday, 144g".
- "Last 4 weeks": 28 squares ending today (today outlined): orange for a protein day,
  green for a logged day, dark for neither.
- "Earned": the milestones already shown.
- Never calories, weight or "days under max". No amber button.
- Analytics: progress_viewed.

Done when: the numbers match the recap's rules; nothing about calories shows.
